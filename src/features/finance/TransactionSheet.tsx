import { Delete, Trash2 } from 'lucide-react'
import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import type { DateRange, Transaction, TransactionKind } from '@/data/finance'
import { cn } from '@/lib/cn'
import { addDays, useToday } from '@/lib/dates'
import { amountToInput, currencySymbol, parseAmount } from '@/lib/money'
import { Button, Input } from '@/ui/controls'
import { Sheet } from '@/ui/Sheet'
import { DEFAULT_CURRENCY } from './parts'
import {
  useAccounts,
  useCategories,
  useCreateTransaction,
  useDeleteTransaction,
  useLastAccountId,
  useUpdateTransaction,
} from './queries'

const KINDS: Array<{ value: TransactionKind; label: string }> = [
  { value: 'expense', label: 'Расход' },
  { value: 'income', label: 'Доход' },
  { value: 'transfer', label: 'Перевод' },
]
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', '⌫']
/** What the amount field may hold while typing: up to 12 digits, a comma, up to 2 decimals. */
const PARTIAL_AMOUNT = /^\d{0,12}(,\d{0,2})?$/

/** Next value of the amount text after a key press; invalid presses leave it unchanged. */
function typeKey(prev: string, key: string): string {
  if (key === '⌫') return prev.slice(0, -1)
  let next: string
  if (key === ',') next = prev === '' ? '0,' : prev.includes(',') ? prev : prev + ','
  else next = prev === '0' ? key : prev + key
  return PARTIAL_AMOUNT.test(next) ? next : prev
}

const groupDigits = (text: string) => {
  const [int = '', frac] = text.split(',')
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0')
  return frac === undefined ? grouped : `${grouped},${frac}`
}

/**
 * Add or edit a transaction. `transaction` null = new one. The form is mounted only while the sheet
 * is open, so every opening starts from fresh defaults.
 */
export function TransactionSheet(props: {
  open: boolean
  transaction: Transaction | null
  range: DateRange
  onClose: () => void
}) {
  return (
    <Sheet open={props.open} onClose={props.onClose}>
      <TransactionForm
        key={props.transaction?.id ?? 'new'}
        transaction={props.transaction}
        range={props.range}
        onClose={props.onClose}
      />
    </Sheet>
  )
}

function Chip(props: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      className={cn(
        'h-8 shrink-0 rounded-full border px-3 text-sm whitespace-nowrap',
        props.active ? 'border-accent bg-accent/15 text-fg' : 'border-line text-muted',
      )}
    >
      {props.children}
    </button>
  )
}

/**
 * Unlike detail sheets, this form has a submit button: the amount is typed key by key and a
 * half-typed amount must not be written. Amount first, own keypad (no system keyboard jump on iOS).
 */
function TransactionForm(props: {
  transaction: Transaction | null
  range: DateRange
  onClose: () => void
}) {
  const { transaction, range, onClose } = props
  const today = useToday()
  const accounts = useAccounts().data ?? []
  const categories = useCategories().data ?? []
  const lastAccountId = useLastAccountId().data ?? null
  const create = useCreateTransaction(range)
  const update = useUpdateTransaction(range)
  const remove = useDeleteTransaction(range)

  const active = accounts.filter((a) => !a.hidden)
  const [kind, setKind] = useState<TransactionKind>(
    (transaction?.kind as TransactionKind | undefined) ?? 'expense',
  )
  const [amount, setAmount] = useState(transaction ? amountToInput(transaction.amount) : '')
  const [categoryId, setCategoryId] = useState<string | null>(transaction?.category_id ?? null)
  const [accountId, setAccountId] = useState(
    transaction?.account_id ??
      active.find((a) => a.id === lastAccountId)?.id ??
      active[0]?.id ??
      '',
  )
  const [toChoice, setToChoice] = useState(transaction?.to_account_id ?? '')
  const [date, setDate] = useState(transaction?.occurred_on ?? today)
  const [comment, setComment] = useState(transaction?.comment ?? '')
  // One id per opened form and a one-shot guard: a double tap never writes twice.
  const [newId] = useState(() => crypto.randomUUID())
  const submitted = useRef(false)

  // Accounts offered: active ones plus the archived account an edited transaction already uses.
  const offered = (current: string | null | undefined) =>
    accounts.filter((a) => !a.hidden || a.id === current)
  const fromAccounts = offered(transaction?.account_id)
  const toAccounts = offered(transaction?.to_account_id).filter((a) => a.id !== accountId)
  const toAccountId = toAccounts.some((a) => a.id === toChoice)
    ? toChoice
    : (toAccounts[0]?.id ?? '')
  const kindCategories = categories.filter(
    (c) => c.kind === kind && (!c.archived || c.id === categoryId),
  )
  const account = accounts.find((a) => a.id === accountId)
  const currency = account?.currency ?? DEFAULT_CURRENCY

  const parsed = parseAmount(amount)
  const valid =
    parsed !== null && account !== undefined && (kind !== 'transfer' || toAccountId !== '')

  function submit() {
    if (!valid || parsed === null || submitted.current) return
    submitted.current = true
    const isTransfer = kind === 'transfer'
    const row = {
      kind,
      amount: parsed,
      currency,
      account_id: accountId,
      to_account_id: isTransfer ? toAccountId : null,
      to_amount: isTransfer ? parsed : null,
      category_id: isTransfer ? null : categoryId,
      occurred_on: date,
      comment: comment.trim() || null,
    }
    if (transaction) update.mutate({ id: transaction.id, patch: row })
    else create.mutate({ id: newId, ...row })
    onClose()
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.target instanceof HTMLInputElement) {
      if (event.key === 'Enter') submit()
      return
    }
    const key = event.key === '.' ? ',' : event.key === 'Backspace' ? '⌫' : event.key
    if (KEYS.includes(key)) {
      event.preventDefault()
      setAmount((prev) => typeKey(prev, key))
    } else if (event.key === 'Enter') {
      event.preventDefault()
      submit()
    }
  }

  const dateChips = [
    { label: 'Сегодня', value: today },
    { label: 'Вчера', value: addDays(today, -1) },
    { label: 'Позавчера', value: addDays(today, -2) },
  ]

  return (
    <div className="flex flex-col gap-3" onKeyDown={onKeyDown}>
      <div className="bg-raised grid grid-cols-3 gap-1 rounded-lg p-1">
        {KINDS.map((k) => (
          <button
            key={k.value}
            type="button"
            onClick={() => {
              if (k.value === kind) return
              setKind(k.value)
              setCategoryId(null)
            }}
            className={cn(
              'h-8 rounded-md text-sm font-medium',
              kind === k.value ? 'bg-surface text-fg shadow-sm' : 'text-muted',
            )}
          >
            {k.label}
          </button>
        ))}
      </div>

      <div
        aria-label="Сумма"
        className={cn(
          'text-right text-4xl font-semibold tabular-nums',
          kind === 'income' && 'text-accent',
          amount === '' && 'text-faint',
        )}
      >
        {groupDigits(amount === '' ? '0' : amount)}
        <span className="text-muted ml-1.5 text-2xl">{currencySymbol(currency)}</span>
      </div>

      {kind === 'transfer' ? (
        <>
          <AccountRow
            label="Откуда"
            accounts={fromAccounts}
            value={accountId}
            onChange={setAccountId}
          />
          <AccountRow
            label="Куда"
            accounts={toAccounts}
            value={toAccountId}
            onChange={setToChoice}
          />
        </>
      ) : (
        <>
          <div className="flex flex-wrap gap-1.5">
            {kindCategories.map((c) => (
              <Chip
                key={c.id}
                active={c.id === categoryId}
                onClick={() => setCategoryId(c.id === categoryId ? null : c.id)}
              >
                {c.icon ? `${c.icon} ${c.name}` : c.name}
              </Chip>
            ))}
            {kindCategories.length === 0 && (
              <span className="text-faint text-sm">
                Категорий нет, добавьте во вкладке «Категории»
              </span>
            )}
          </div>
          <AccountRow
            label="Счёт"
            accounts={fromAccounts}
            value={accountId}
            onChange={setAccountId}
          />
        </>
      )}

      <div className="flex items-center gap-1.5 overflow-x-auto">
        {dateChips.map((chip) => (
          <Chip key={chip.label} active={date === chip.value} onClick={() => setDate(chip.value)}>
            {chip.label}
          </Chip>
        ))}
        <Input
          type="date"
          aria-label="Дата"
          value={date}
          max={today}
          onChange={(e) => e.target.value && setDate(e.target.value)}
          className="h-8 w-auto min-w-0 shrink px-2 text-sm"
        />
      </div>

      <Input
        placeholder="Заметка"
        aria-label="Заметка"
        value={comment}
        maxLength={500}
        onChange={(e) => setComment(e.target.value)}
      />

      <div className="grid grid-cols-3 gap-1.5">
        {KEYS.map((key) => (
          <button
            key={key}
            type="button"
            aria-label={key === '⌫' ? 'Стереть' : key}
            onClick={() => setAmount((prev) => typeKey(prev, key))}
            className="bg-raised active:bg-line flex h-12 items-center justify-center rounded-md text-xl font-medium select-none"
          >
            {key === '⌫' ? <Delete size={22} /> : key}
          </button>
        ))}
      </div>

      <div className="flex gap-2">
        {transaction && (
          <Button
            variant="danger"
            onClick={() => {
              if (!window.confirm('Удалить операцию?')) return
              remove.mutate(transaction.id)
              onClose()
            }}
          >
            <Trash2 size={16} /> Удалить
          </Button>
        )}
        <Button
          variant="primary"
          className="h-12 flex-1 text-base"
          disabled={!valid}
          onClick={submit}
        >
          {transaction ? 'Сохранить' : 'Добавить'}
        </Button>
      </div>
    </div>
  )
}

function AccountRow(props: {
  label: string
  accounts: Array<{ id: string; name: string }>
  value: string
  onChange: (id: string) => void
}) {
  return (
    <div className="flex items-center gap-1.5 overflow-x-auto">
      <span className="text-faint w-14 shrink-0 text-xs">{props.label}</span>
      {props.accounts.map((a) => (
        <Chip key={a.id} active={a.id === props.value} onClick={() => props.onChange(a.id)}>
          {a.name}
        </Chip>
      ))}
      {props.accounts.length === 0 && <span className="text-faint text-sm">Нет других счетов</span>}
    </div>
  )
}
