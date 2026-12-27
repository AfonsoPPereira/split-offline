import * as fc from 'fast-check'
import { describe, expect, test } from 'vitest'
import {
  amountToInput,
  calculateBalances,
  MAX_AMOUNT_CENTS,
  parseAmount,
  sharesMatchTotal,
  splitEqually,
  suggestSettlements,
  sumShares,
} from './money'

const amount = fc.integer({ min: 1, max: MAX_AMOUNT_CENTS })
const members = fc.uniqueArray(fc.uuid(), { minLength: 1, maxLength: 12 })
const total = (balances: Map<string, number>) => [...balances.values()].reduce((a, b) => a + b, 0)

/** A group with random expenses (split equally) and settlements. */
const ledger = members.chain((ids) => {
  const member = fc.constantFrom(...ids)
  return fc.record({
    ids: fc.constant(ids),
    expenses: fc.array(
      fc
        .record({ payerId: member, amountCents: amount, among: fc.subarray(ids, { minLength: 1 }) })
        .map(({ payerId, amountCents, among }) => ({
          payerId,
          amountCents,
          shares: splitEqually(amountCents, among),
        })),
      { maxLength: 15 },
    ),
    settlements: fc.array(fc.record({ fromId: member, toId: member, amountCents: amount }), {
      maxLength: 5,
    }),
  })
})

describe('splitEqually', () => {
  test('gives the extra cent to the first member in ID order', () => {
    expect(splitEqually(1000, ['c', 'a', 'b'])).toEqual({ a: 334, b: 333, c: 333 })
  })

  test('shares always equal the total and differ by one cent at most', () => {
    fc.assert(
      fc.property(amount, members, (cents, ids) => {
        const shares = splitEqually(cents, ids)
        const values = Object.values(shares)
        expect(sumShares(shares)).toBe(cents)
        expect(sharesMatchTotal(cents, shares)).toBe(true)
        expect(Math.max(...values) - Math.min(...values)).toBeLessThanOrEqual(1)
      }),
    )
  })

  test('the order in which members are listed does not matter', () => {
    fc.assert(
      fc.property(amount, members, (cents, ids) => {
        expect(splitEqually(cents, [...ids].reverse())).toEqual(splitEqually(cents, ids))
      }),
    )
  })

  test.each([0, -1, 1.5, NaN, MAX_AMOUNT_CENTS + 1])('rejects %s as an amount', (cents) => {
    expect(() => splitEqually(cents, ['a'])).toThrow(RangeError)
  })

  test('rejects an expense without members', () => {
    expect(() => splitEqually(100, [])).toThrow(RangeError)
  })
})

describe('sharesMatchTotal', () => {
  test.each([
    ['a sum below the total', { a: 50, b: 49 }],
    ['negative shares', { a: 101, b: -1 }],
    ['fractions of a cent', { a: 50.5, b: 49.5 }],
    ['no shares', {}],
  ])('rejects %s', (_, shares) => {
    expect(sharesMatchTotal(100, shares as Record<string, number>)).toBe(false)
  })
})

describe('calculateBalances', () => {
  test('counts expenses and settlements', () => {
    const balances = calculateBalances(
      ['a', 'b'],
      [{ payerId: 'a', amountCents: 1000, shares: { a: 500, b: 500 } }],
      [{ fromId: 'b', toId: 'a', amountCents: 200 }],
    )
    expect(Object.fromEntries(balances)).toEqual({ a: 300, b: -300 })
  })

  test('always adds up to zero', () => {
    fc.assert(
      fc.property(ledger, ({ ids, expenses, settlements }) => {
        expect(total(calculateBalances(ids, expenses, settlements))).toBe(0)
      }),
    )
  })
})

describe('suggestSettlements', () => {
  test('matches the largest debtor with the largest creditor', () => {
    const balances = new Map([['a', 700], ['b', 100], ['c', -500], ['d', -300]])
    expect(suggestSettlements(balances)).toEqual([
      { fromId: 'c', toId: 'a', amountCents: 500 },
      { fromId: 'd', toId: 'a', amountCents: 200 },
      { fromId: 'd', toId: 'b', amountCents: 100 },
    ])
  })

  test('leaves everyone even, with at most n - 1 payments', () => {
    fc.assert(
      fc.property(ledger, ({ ids, expenses, settlements }) => {
        const payments = suggestSettlements(calculateBalances(ids, expenses, settlements))
        const after = calculateBalances(ids, expenses, [...settlements, ...payments])
        expect([...after.values()].every((cents) => cents === 0)).toBe(true)
        expect(payments.length).toBeLessThanOrEqual(ids.length - 1)
        expect(payments.every(({ amountCents }) => amountCents > 0)).toBe(true)
      }),
    )
  })

  test('does not depend on the order of the members', () => {
    fc.assert(
      fc.property(ledger, ({ ids, expenses, settlements }) => {
        const balances = calculateBalances(ids, expenses, settlements)
        const reversed = new Map([...balances].reverse())
        expect(suggestSettlements(reversed)).toEqual(suggestSettlements(balances))
      }),
    )
  })
})

describe('amount input', () => {
  test.each([['12', 1200], ['12.5', 1250], ['12,50', 1250], [' 0.07 ', 7]])('reads %s', (text, cents) => {
    expect(parseAmount(text)).toBe(cents)
  })

  test.each(['', 'abc', '-5', '1.234', '1e3', '99999999'])('rejects "%s"', (text) => {
    expect(parseAmount(text)).toBeNull()
  })

  test('survives a round trip', () => {
    fc.assert(
      fc.property(amount, (cents) => {
        expect(parseAmount(amountToInput(cents))).toBe(cents)
      }),
    )
  })
})
