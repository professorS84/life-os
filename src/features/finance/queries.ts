import { keepPreviousData, useQuery } from '@tanstack/react-query'
import {
  countAccountUsage,
  countCategoryUsage,
  createAccount,
  createCategory,
  createTransaction,
  deleteAccount,
  deleteCategory,
  deleteTransaction,
  getHideBalances,
  getLastEntry,
  getPeriodSummary,
  listAccounts,
  listBalances,
  listBalanceTotals,
  listCategories,
  listCategoryShares,
  listCategoryTransactions,
  listDayTotals,
  listTransactions,
  listTransfers,
  setAccountBalance,
  setHideBalances,
  updateAccount,
  updateCategory,
  updateTransaction,
  type Account,
  type AccountBalance,
  type AccountPatch,
  type Category,
  type CategoryKind,
  type CategoryPatch,
  type DateRange,
  type NewAccount,
  type NewCategory,
  type NewTransaction,
  type Transaction,
  type TransactionPatch,
} from '@/data/finance'
import { addMonths, type ISODate } from '@/lib/dates'
import { useOptimisticMutation } from '@/lib/optimistic'

/**
 * Query keys. Small sets (accounts, categories) are one list each; transactions and day totals are
 * keyed by the month range. Balances, totals and day totals come from SQL and are refetched after writes.
 */
export const financeKeys = {
  accounts: ['finance', 'accounts'] as const,
  balances: ['finance', 'balances'] as const,
  totals: ['finance', 'totals'] as const,
  categories: ['finance', 'categories'] as const,
  transactions: (r: DateRange) => ['finance', 'transactions', r.from, r.to] as const,
  allDays: ['finance', 'days'] as const,
  days: (r: DateRange, accountId: string | null) =>
    ['finance', 'days', r.from, r.to, accountId ?? 'all'] as const,
  lastEntry: ['finance', 'last-entry'] as const,
  /** Everything computed from transactions for «Обзор» and the transfer history. */
  reports: ['finance', 'reports'] as const,
  summary: (r: DateRange, accountId: string | null) =>
    ['finance', 'reports', 'summary', r.from, r.to, accountId ?? 'all'] as const,
  shares: (r: DateRange, kind: CategoryKind, accountId: string | null) =>
    ['finance', 'reports', 'shares', r.from, r.to, kind, accountId ?? 'all'] as const,
  categoryOps: (input: CategoryOpsInput) =>
    [
      'finance',
      'reports',
      'category-ops',
      input.range.from,
      input.range.to,
      input.kind,
      input.categoryId ?? 'none',
      input.currency,
      input.accountId ?? 'all',
    ] as const,
  transfers: ['finance', 'reports', 'transfers'] as const,
  hideBalances: ['settings', 'hide-balances'] as const,
  usage: (kind: 'account' | 'category', id: string) => ['finance', 'usage', kind, id] as const,
}

export interface CategoryOpsInput {
  range: DateRange
  kind: CategoryKind
  categoryId: string | null
  currency: string
  accountId: string | null
}

/** [first day of the month, first day of the next month). */
export const monthRange = (month: ISODate): DateRange => ({ from: month, to: addMonths(month, 1) })

export const useAccounts = () => useQuery({ queryKey: financeKeys.accounts, queryFn: listAccounts })
export const useBalances = () => useQuery({ queryKey: financeKeys.balances, queryFn: listBalances })
export const useBalanceTotals = () =>
  useQuery({ queryKey: financeKeys.totals, queryFn: listBalanceTotals })
export const useCategories = () =>
  useQuery({ queryKey: financeKeys.categories, queryFn: listCategories })
export const useTransactions = (range: DateRange) =>
  useQuery({ queryKey: financeKeys.transactions(range), queryFn: () => listTransactions(range) })
export const useDayTotals = (range: DateRange, accountId: string | null = null) =>
  useQuery({
    queryKey: financeKeys.days(range, accountId),
    queryFn: () => listDayTotals({ range, accountId }),
  })
export const useLastEntry = () =>
  useQuery({ queryKey: financeKeys.lastEntry, queryFn: getLastEntry })
export const usePeriodSummary = (range: DateRange, accountId: string | null) =>
  useQuery({
    queryKey: financeKeys.summary(range, accountId),
    queryFn: () => getPeriodSummary({ range, accountId }),
    // Moving between periods keeps the old numbers on screen until the new ones arrive.
    placeholderData: keepPreviousData,
  })
export const useCategoryShares = (range: DateRange, kind: CategoryKind, accountId: string | null) =>
  useQuery({
    queryKey: financeKeys.shares(range, kind, accountId),
    queryFn: () => listCategoryShares({ range, kind, accountId }),
    placeholderData: keepPreviousData,
  })
export const useCategoryTransactions = (input: CategoryOpsInput, enabled: boolean) =>
  useQuery({
    queryKey: financeKeys.categoryOps(input),
    queryFn: () => listCategoryTransactions(input),
    enabled,
  })
/** The latest transfers (the history on «Счета»). */
export const TRANSFER_HISTORY_LIMIT = 200
export const useTransfers = (enabled: boolean) =>
  useQuery({
    queryKey: financeKeys.transfers,
    queryFn: () => listTransfers(TRANSFER_HISTORY_LIMIT),
    enabled,
  })
export const useHideBalances = () =>
  useQuery({ queryKey: financeKeys.hideBalances, queryFn: getHideBalances })

/** How many transactions / recurring payments use the account or category (decides delete vs archive). */
export const useAccountUsage = (id: string) =>
  useQuery({
    queryKey: financeKeys.usage('account', id),
    queryFn: () => countAccountUsage(id),
    staleTime: 0,
  })
export const useCategoryUsage = (id: string) =>
  useQuery({
    queryKey: financeKeys.usage('category', id),
    queryFn: () => countCategoryUsage(id),
    staleTime: 0,
  })

const now = () => new Date().toISOString()

/** Everything a transaction write changes on the server side. */
const AFTER_TRANSACTION = [
  financeKeys.balances,
  financeKeys.totals,
  financeKeys.allDays,
  financeKeys.lastEntry,
  financeKeys.reports,
]
const AFTER_ACCOUNT = [financeKeys.balances, financeKeys.totals]

const inRange = (day: string, range: DateRange) => day >= range.from && day < range.to

/** Newest day first, newest entry first inside a day (same order as the server query). */
const byDayDesc = (a: Transaction, b: Transaction) =>
  b.occurred_on.localeCompare(a.occurred_on) || b.created_at.localeCompare(a.created_at)

// ---- Transactions ----

export function useCreateTransaction(range: DateRange) {
  return useOptimisticMutation<NewTransaction, Transaction[]>({
    queryKey: financeKeys.transactions(range),
    mutationFn: createTransaction,
    update: (list, input) =>
      inRange(input.occurred_on, range)
        ? [
            { ...input, user_id: '', photo_path: null, created_at: now(), updated_at: now() },
            ...list,
          ].sort(byDayDesc)
        : list,
    errorMessage: 'Не удалось добавить операцию',
    invalidate: AFTER_TRANSACTION,
  })
}

export function useUpdateTransaction(range: DateRange) {
  return useOptimisticMutation<{ id: string; patch: TransactionPatch }, Transaction[]>({
    queryKey: financeKeys.transactions(range),
    mutationFn: updateTransaction,
    update: (list, { id, patch }) =>
      list
        .map((t) => (t.id === id ? { ...t, ...patch } : t))
        .filter((t) => inRange(t.occurred_on, range))
        .sort(byDayDesc),
    errorMessage: 'Не удалось сохранить операцию',
    invalidate: [...AFTER_TRANSACTION, ['finance', 'transactions']],
  })
}

export function useDeleteTransaction(range: DateRange) {
  return useOptimisticMutation<string, Transaction[]>({
    queryKey: financeKeys.transactions(range),
    mutationFn: deleteTransaction,
    update: (list, id) => list.filter((t) => t.id !== id),
    errorMessage: 'Не удалось удалить операцию',
    invalidate: AFTER_TRANSACTION,
  })
}

// ---- Accounts ----

export function useCreateAccount() {
  return useOptimisticMutation<NewAccount, Account[]>({
    queryKey: financeKeys.accounts,
    mutationFn: createAccount,
    update: (list, input) => [
      ...list,
      {
        ...input,
        user_id: '',
        icon: null,
        color: null,
        hidden: false,
        include_in_total: true,
        created_at: now(),
        updated_at: now(),
      },
    ],
    errorMessage: 'Не удалось создать счёт',
    invalidate: AFTER_ACCOUNT,
  })
}

export function useUpdateAccount() {
  return useOptimisticMutation<{ id: string; patch: AccountPatch }, Account[]>({
    queryKey: financeKeys.accounts,
    mutationFn: updateAccount,
    update: (list, { id, patch }) => list.map((a) => (a.id === id ? { ...a, ...patch } : a)),
    errorMessage: 'Не удалось сохранить счёт',
    invalidate: AFTER_ACCOUNT,
  })
}

export function useDeleteAccount() {
  return useOptimisticMutation<string, Account[]>({
    queryKey: financeKeys.accounts,
    mutationFn: deleteAccount,
    update: (list, id) => list.filter((a) => a.id !== id),
    errorMessage: 'Не удалось удалить счёт: по нему есть операции. Отправьте его в архив.',
    invalidate: AFTER_ACCOUNT,
  })
}

/** Real balance: the cached balance shows the target at once; SQL writes the adjustment row. */
export function useSetAccountBalance() {
  return useOptimisticMutation<
    { id: string; accountId: string; target: number; on: string },
    AccountBalance[],
    number
  >({
    queryKey: financeKeys.balances,
    mutationFn: setAccountBalance,
    update: (list, { accountId, target }) =>
      list.map((b) => (b.account_id === accountId ? { ...b, balance: target } : b)),
    errorMessage: 'Не удалось изменить остаток',
    invalidate: [
      financeKeys.totals,
      ['finance', 'transactions'],
      financeKeys.lastEntry,
      financeKeys.reports,
    ],
  })
}

// ---- Categories ----

export function useCreateCategory() {
  return useOptimisticMutation<NewCategory, Category[]>({
    queryKey: financeKeys.categories,
    mutationFn: createCategory,
    update: (list, input) => [
      ...list,
      {
        ...input,
        user_id: '',
        parent_id: null,
        archived: false,
        created_at: now(),
        updated_at: now(),
      },
    ],
    errorMessage: 'Не удалось добавить категорию',
  })
}

export function useUpdateCategory() {
  return useOptimisticMutation<{ id: string; patch: CategoryPatch }, Category[]>({
    queryKey: financeKeys.categories,
    mutationFn: updateCategory,
    update: (list, { id, patch }) => list.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    errorMessage: 'Не удалось сохранить категорию',
  })
}

// ---- Settings ----

export function useSetHideBalances() {
  return useOptimisticMutation<boolean, boolean>({
    queryKey: financeKeys.hideBalances,
    mutationFn: setHideBalances,
    update: (_old, hide) => hide,
    errorMessage: 'Не удалось сохранить настройку',
  })
}

export function useDeleteCategory() {
  return useOptimisticMutation<string, Category[]>({
    queryKey: financeKeys.categories,
    mutationFn: deleteCategory,
    update: (list, id) => list.filter((c) => c.id !== id),
    errorMessage: 'Не удалось удалить категорию',
  })
}
