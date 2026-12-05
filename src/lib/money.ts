/**
 * Money is an integer number of minor units (kopecks) plus a currency code. Never floats:
 * user input is parsed digit by digit, output is built from the integer and remainder parts.
 * Amounts from the API are JS numbers (Postgres bigint); safe up to 2^53 kopecks, far beyond any balance.
 */

const MINOR_DIGITS = 2
const MAX_MAJOR_DIGITS = 12

const SYMBOLS: Record<string, string> = { RUB: '₽', USD: '$', EUR: '€' }
const groupFormat = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 })

export const currencySymbol = (currency: string) => SYMBOLS[currency] ?? currency

/** "1 234,5" / "-1234.50" / "15" → minor units, or null. Zero and a leading minus are accepted here. */
function parseMinor(input: string): number | null {
  const text = input
    .replace(/[\s\u00a0]/g, '')
    .replace(',', '.')
    .replace('−', '-')
  const match = /^(-?)(\d+)(?:\.(\d*))?$/.exec(text)
  if (!match) return null
  const major = (match[2] ?? '').replace(/^0+(?=\d)/, '')
  const minor = match[3] ?? ''
  if (major.length > MAX_MAJOR_DIGITS || minor.length > MINOR_DIGITS) return null
  const value = Number(major) * 100 + Number(minor.padEnd(MINOR_DIGITS, '0'))
  return match[1] === '-' ? -value : value
}

/** Transaction amount: a positive number with at most 2 decimals, else null. */
export function parseAmount(input: string): number | null {
  const value = parseMinor(input)
  return value !== null && value > 0 ? value : null
}

/** Account opening balance: empty = 0, may be negative (a card in debt). Null when unreadable. */
export function parseBalance(input: string): number | null {
  return input.trim() === '' ? 0 : parseMinor(input)
}

/** Inverse of parseAmount for editing: 150050 → "1500,5"; 150000 → "1500"; −500 → "-5". */
export function amountToInput(minor: number): string {
  const sign = minor < 0 ? '-' : ''
  const abs = Math.abs(minor)
  const major = Math.trunc(abs / 100)
  const rest = abs % 100
  if (rest === 0) return sign + String(major)
  return `${sign}${major},${String(rest).padStart(2, '0').replace(/0$/, '')}`
}

/** "1 234 ₽", "1 234,50 ₽"; `sign` adds "+" / "−" in front. Kopecks are shown only when not zero. */
export function formatMoney(
  minor: number,
  currency = 'RUB',
  options: { sign?: '+' | '-' } = {},
): string {
  const negative = minor < 0
  const abs = Math.abs(minor)
  const major = Math.trunc(abs / 100)
  const rest = abs % 100
  const body = groupFormat.format(major) + (rest ? ',' + String(rest).padStart(2, '0') : '')
  const sign = options.sign === '+' ? '+' : options.sign === '-' || negative ? '−' : ''
  return `${sign}${body}\u00a0${currencySymbol(currency)}`
}

/** Placeholder shown instead of a hidden balance. */
export const HIDDEN_MONEY = '•••'
