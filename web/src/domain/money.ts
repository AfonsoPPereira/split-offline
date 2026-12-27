/** Money is always integer cents. Shares map a member ID to that member's part of an expense. */
export type Shares = Record<string, number>

export interface ExpenseAmounts {
  payerId: string
  amountCents: number
  shares: Shares
}

export interface Payment {
  fromId: string
  toId: string
  amountCents: number
}

/** The largest amount accepted, in line with the API's 4-byte integer columns. */
export const MAX_AMOUNT_CENTS = 1_000_000_000

export function isValidAmount(cents: number): boolean {
  return Number.isInteger(cents) && cents > 0 && cents <= MAX_AMOUNT_CENTS
}

/**
 * Plain code unit order. `localeCompare` depends on the device's language, and
 * two devices must never disagree about who gets the extra cent.
 */
function compareIds(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0
}

/** Splits equally. The cents that are left over go to the first members in ID order. */
export function splitEqually(amountCents: number, memberIds: string[]): Shares {
  if (!isValidAmount(amountCents)) throw new RangeError('Amount must be a positive number of cents')
  const ids = [...new Set(memberIds)].sort(compareIds)
  if (ids.length === 0) throw new RangeError('An expense needs at least one member')

  const base = Math.floor(amountCents / ids.length)
  const extra = amountCents % ids.length
  return Object.fromEntries(ids.map((id, index) => [id, base + (index < extra ? 1 : 0)]))
}

export function sumShares(shares: Shares): number {
  return Object.values(shares).reduce((sum, cents) => sum + cents, 0)
}

export function sharesMatchTotal(amountCents: number, shares: Shares): boolean {
  const values = Object.values(shares)
  return (
    values.length > 0 &&
    values.every((cents) => Number.isInteger(cents) && cents >= 0) &&
    sumShares(shares) === amountCents
  )
}

interface Money {
  amountCents: number
  splitMode: string
  shares: Shares
}

/** Amount and split count as one value: comparing them apart could hide shares that do not add up. */
export function sameMoney(a: Money, b: Money): boolean {
  const ids = Object.keys(a.shares)
  return (
    a.amountCents === b.amountCents &&
    a.splitMode === b.splitMode &&
    ids.length === Object.keys(b.shares).length &&
    ids.every((id) => a.shares[id] === b.shares[id])
  )
}

/** Positive: the group owes this member. Negative: this member owes the group. */
export function calculateBalances(
  memberIds: string[],
  expenses: ExpenseAmounts[],
  settlements: Payment[],
): Map<string, number> {
  const balances = new Map(memberIds.map((id) => [id, 0]))
  const add = (id: string, cents: number) => balances.set(id, (balances.get(id) ?? 0) + cents)

  for (const expense of expenses) {
    add(expense.payerId, expense.amountCents)
    for (const [id, cents] of Object.entries(expense.shares)) add(id, -cents)
  }
  for (const { fromId, toId, amountCents } of settlements) {
    add(fromId, amountCents)
    add(toId, -amountCents)
  }
  return balances
}

/**
 * Matches the largest debtor with the largest creditor until everyone is even.
 * Each payment clears at least one person, so n people need at most n - 1
 * payments. That is not always the minimum: finding it is NP-hard.
 */
export function suggestSettlements(balances: Map<string, number>): Payment[] {
  const open = [...balances].map(([id, cents]) => ({ id, cents })).filter(({ cents }) => cents !== 0)
  const payments: Payment[] = []

  while (open.length > 1) {
    open.sort((a, b) => a.cents - b.cents || compareIds(a.id, b.id))
    const debtor = open[0]
    const creditor = open.reduce((best, entry) => (entry.cents > best.cents ? entry : best))
    if (debtor.cents >= 0 || creditor.cents <= 0) break

    const amountCents = Math.min(-debtor.cents, creditor.cents)
    payments.push({ fromId: debtor.id, toId: creditor.id, amountCents })
    debtor.cents += amountCents
    creditor.cents -= amountCents
    for (const entry of [debtor, creditor]) {
      if (entry.cents === 0) open.splice(open.indexOf(entry), 1)
    }
  }
  return payments
}

/** Reads what people type ("12", "12.5", "12,50"). Returns null when it is not a valid amount. */
export function parseAmount(text: string): number | null {
  const match = /^(\d{1,8})(?:[.,](\d{1,2}))?$/.exec(text.trim())
  if (!match) return null
  const cents = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'))
  return cents <= MAX_AMOUNT_CENTS ? cents : null
}

/** The text shown in an amount input. Avoids floats, unlike `(cents / 100).toFixed(2)`. */
export function amountToInput(cents: number): string {
  return `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, '0')}`
}

export function formatMoney(cents: number, currency: string): string {
  return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(cents / 100)
}
