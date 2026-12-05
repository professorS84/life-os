import { supabase, unwrap } from './client'
import type { Row, UpdateRow } from './rows'

export type Account = Row<'accounts'>
export type AccountPatch = UpdateRow<'accounts'>
export type Category = Row<'categories'>
export type CategoryPatch = UpdateRow<'categories'>
export type Transaction = Row<'transactions'>
export type TransactionPatch = UpdateRow<'transactions'>

/** 'adjustment' = balance correction: signed amount, changes the balance only, never in totals. */
export type TransactionKind = 'expense' | 'income' | 'transfer' | 'adjustment'
export type CategoryKind = 'expense' | 'income'

export interface AccountBalance {
  account_id: string
  balance: number
}
export interface BalanceTotal {
  currency: string
  total: number
  accounts: number
}
export interface DayTotal {
  day: string
  currency: string
  expense: number
  income: number
}
/** Half-open date range [from, to), 'YYYY-MM-DD'. */
export interface DateRange {
  from: string
  to: string
}

/** Ids are generated on the client: the optimistic row and the server row are the same row. */
export interface NewAccount {
  id: string
  name: string
  type: string
  currency: string
  initial_balance: number
  sort: number
}
export interface NewCategory {
  id: string
  kind: CategoryKind
  name: string
  icon: string | null
  color: string | null
  sort: number
}
export interface NewTransaction {
  id: string
  kind: TransactionKind
  amount: number
  currency: string
  account_id: string
  to_account_id: string | null
  to_amount: number | null
  category_id: string | null
  occurred_on: string
  comment: string | null
}

// ---- Accounts and balances ----

/** All accounts, archived (hidden) ones included: old transactions still show their account name. */
export async function listAccounts(): Promise<Account[]> {
  return unwrap(await supabase.from('accounts').select('*').order('sort').order('created_at'))
}

export async function listBalances(): Promise<AccountBalance[]> {
  const rows = unwrap(await supabase.from('account_balances').select('account_id, balance'))
  return rows.flatMap((r) =>
    r.account_id === null ? [] : [{ account_id: r.account_id, balance: r.balance ?? 0 }],
  )
}

export async function listBalanceTotals(): Promise<BalanceTotal[]> {
  const rows = unwrap(await supabase.from('balance_totals').select('currency, total, accounts'))
  return rows.flatMap((r) =>
    r.currency === null
      ? []
      : [{ currency: r.currency, total: r.total ?? 0, accounts: r.accounts ?? 0 }],
  )
}

export async function createAccount(input: NewAccount): Promise<void> {
  unwrap(
    await supabase.from('accounts').upsert(input, { onConflict: 'id', ignoreDuplicates: true }),
  )
}

export async function updateAccount(input: { id: string; patch: AccountPatch }): Promise<void> {
  unwrap(await supabase.from('accounts').update(input.patch).eq('id', input.id))
}

/** Fails (foreign key) when the account has transactions; archive it instead. */
export async function deleteAccount(id: string): Promise<void> {
  unwrap(await supabase.from('accounts').delete().eq('id', id))
}

/** Transactions and recurring payments that use the account (from either side of a transfer). */
export async function countAccountUsage(id: string): Promise<number> {
  const filter = `account_id.eq.${id},to_account_id.eq.${id}`
  const [transactions, recurring] = await Promise.all([
    supabase.from('transactions').select('id', { count: 'exact', head: true }).or(filter),
    supabase.from('recurring_payments').select('id', { count: 'exact', head: true }).or(filter),
  ])
  if (transactions.error) throw new Error(transactions.error.message)
  if (recurring.error) throw new Error(recurring.error.message)
  return (transactions.count ?? 0) + (recurring.count ?? 0)
}

/**
 * Writes one 'adjustment' transaction so the balance becomes `target` (SQL computes the difference).
 * `id` is generated on the client: a resent call writes nothing. Returns the adjustment amount.
 */
export async function setAccountBalance(input: {
  id: string
  accountId: string
  target: number
  on: string
}): Promise<number> {
  return unwrap(
    await supabase.rpc('set_account_balance', {
      p_account_id: input.accountId,
      p_target: input.target,
      p_transaction_id: input.id,
      p_on: input.on,
    }),
  )
}

// ---- Categories ----

export async function listCategories(): Promise<Category[]> {
  return unwrap(await supabase.from('categories').select('*').order('sort').order('created_at'))
}

export async function createCategory(input: NewCategory): Promise<void> {
  unwrap(
    await supabase.from('categories').upsert(input, { onConflict: 'id', ignoreDuplicates: true }),
  )
}

export async function updateCategory(input: { id: string; patch: CategoryPatch }): Promise<void> {
  unwrap(await supabase.from('categories').update(input.patch).eq('id', input.id))
}

/** Callers delete only unused categories: the foreign key would set used ones to null and lose history. */
export async function deleteCategory(id: string): Promise<void> {
  unwrap(await supabase.from('categories').delete().eq('id', id))
}

export async function countCategoryUsage(id: string): Promise<number> {
  const [transactions, recurring] = await Promise.all([
    supabase
      .from('transactions')
      .select('id', { count: 'exact', head: true })
      .eq('category_id', id),
    supabase
      .from('recurring_payments')
      .select('id', { count: 'exact', head: true })
      .eq('category_id', id),
  ])
  if (transactions.error) throw new Error(transactions.error.message)
  if (recurring.error) throw new Error(recurring.error.message)
  return (transactions.count ?? 0) + (recurring.count ?? 0)
}

// ---- Transactions ----

export async function listTransactions(range: DateRange): Promise<Transaction[]> {
  return unwrap(
    await supabase
      .from('transactions')
      .select('*')
      .gte('occurred_on', range.from)
      .lt('occurred_on', range.to)
      .order('occurred_on', { ascending: false })
      .order('created_at', { ascending: false }),
  )
}

/** Insert that ignores a row with the same id: a resent request never creates a duplicate. */
export async function createTransaction(input: NewTransaction): Promise<void> {
  unwrap(
    await supabase.from('transactions').upsert(input, { onConflict: 'id', ignoreDuplicates: true }),
  )
}

export async function updateTransaction(input: {
  id: string
  patch: TransactionPatch
}): Promise<void> {
  unwrap(await supabase.from('transactions').update(input.patch).eq('id', input.id))
}

export async function deleteTransaction(id: string): Promise<void> {
  unwrap(await supabase.from('transactions').delete().eq('id', id))
}

/** Expense and income per day (SQL, transfers and adjustments excluded); one account or all. */
export async function listDayTotals(input: {
  range: DateRange
  accountId: string | null
}): Promise<DayTotal[]> {
  return unwrap(
    await supabase.rpc('finance_day_totals', {
      p_from: input.range.from,
      p_to: input.range.to,
      ...(input.accountId ? { p_account_id: input.accountId } : {}),
    }),
  )
}

// ---- Overview (slice 2) ----

/** Expense, income and balance adjustments of a period in one currency (SQL). */
export interface PeriodSummary {
  currency: string
  expense: number
  income: number
  adjustment_in: number
  adjustment_out: number
}
/** Sum of one category in a period; `percent` is a whole share, the shares of a currency add up to 100. */
export interface CategoryShare {
  currency: string
  category_id: string | null
  amount: number
  operations: number
  percent: number
}

export async function getPeriodSummary(input: {
  range: DateRange
  accountId: string | null
}): Promise<PeriodSummary[]> {
  return unwrap(
    await supabase.rpc('finance_period_summary', {
      p_from: input.range.from,
      p_to: input.range.to,
      ...(input.accountId ? { p_account_id: input.accountId } : {}),
    }),
  )
}

export async function listCategoryShares(input: {
  range: DateRange
  kind: CategoryKind
  accountId: string | null
}): Promise<CategoryShare[]> {
  const rows = unwrap(
    await supabase.rpc('finance_period_categories', {
      p_from: input.range.from,
      p_to: input.range.to,
      p_kind: input.kind,
      ...(input.accountId ? { p_account_id: input.accountId } : {}),
    }),
  )
  // The generated type misses that the «Без категории» row has a null id.
  return rows.map((r) => ({ ...r, category_id: (r.category_id as string | null) ?? null }))
}

/** Operations of one category (null = «Без категории») in a period, newest first. */
export async function listCategoryTransactions(input: {
  range: DateRange
  kind: CategoryKind
  categoryId: string | null
  currency: string
  accountId: string | null
}): Promise<Transaction[]> {
  let query = supabase
    .from('transactions')
    .select('*')
    .eq('kind', input.kind)
    .eq('currency', input.currency)
    .gte('occurred_on', input.range.from)
    .lt('occurred_on', input.range.to)
  query = input.categoryId
    ? query.eq('category_id', input.categoryId)
    : query.is('category_id', null)
  if (input.accountId) query = query.eq('account_id', input.accountId)
  return unwrap(
    await query
      .order('occurred_on', { ascending: false })
      .order('created_at', { ascending: false }),
  )
}

/** The latest transfers between accounts, newest first. */
export async function listTransfers(limit: number): Promise<Transaction[]> {
  return unwrap(
    await supabase
      .from('transactions')
      .select('*')
      .eq('kind', 'transfer')
      .order('occurred_on', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(limit),
  )
}

export interface LastEntry {
  account_id: string
  occurred_on: string
}

/**
 * Account and date of the most recently entered operation (balance corrections aside): the default
 * account of the next one and the «Последняя» date chip.
 */
export async function getLastEntry(): Promise<LastEntry | null> {
  const { data, error } = await supabase
    .from('transactions')
    .select('account_id, occurred_on')
    .neq('kind', 'adjustment')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error) throw new Error(error.message)
  return data ?? null
}

// ---- Settings ----

export async function getHideBalances(): Promise<boolean> {
  const { data, error } = await supabase.from('user_settings').select('hide_balances').maybeSingle()
  if (error) throw new Error(error.message)
  return data?.hide_balances ?? false
}

export async function setHideBalances(hide: boolean): Promise<void> {
  const { data } = await supabase.auth.getSession()
  const userId = data.session?.user.id
  if (!userId) throw new Error('Нет сессии')
  unwrap(await supabase.from('user_settings').update({ hide_balances: hide }).eq('user_id', userId))
}
