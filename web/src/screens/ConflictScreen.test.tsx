import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { ApiExpense } from '../api/client'
import App from '../App'
import { addExpense, createGroup, updateExpense, type ExpenseInput } from '../db/actions'
import { db } from '../db/db'
import { pushGroup } from '../sync/push'
import { saveServerRecord } from '../sync/records'
import { signInAs } from '../test/data'
import { stubOffline, stubPush } from '../test/server'

const user = userEvent.setup()
let me: string
let groupId: string
let expenseId: string
let input: ExpenseInput

beforeEach(async () => {
  me = await signInAs('Ana')
  groupId = await createGroup('Trip', 'EUR')
  input = {
    payerId: me,
    description: 'Dinner',
    amountCents: 1000,
    splitMode: 'equal',
    shares: { [me]: 1000 },
    spentOn: '2026-12-27',
  }
  expenseId = await addExpense(groupId, input)
  stubPush(() => ({ status: 'applied', version: 1 }))
  await pushGroup(groupId)
})

afterEach(() => vi.unstubAllGlobals())

const theirs = (overrides: Partial<ApiExpense> = {}): ApiExpense => ({
  id: expenseId,
  payer_id: me,
  description: 'Team dinner',
  amount_cents: 2000,
  split_mode: 'equal',
  shares: { [me]: 2000 },
  spent_on: '2026-12-27',
  version: 2,
  deleted_at: null,
  ...overrides,
})

/** This device changes the amount to 30.00, and the server answers with a conflict. */
async function clash(fields: string[], record: ApiExpense) {
  await updateExpense(expenseId, { ...input, amountCents: 3000 })
  stubPush(() => ({ status: 'conflict', fields, record }) as never)
  await pushGroup(groupId)
  stubOffline()
  render(
    <MemoryRouter initialEntries={[`/groups/${groupId}`]}>
      <App />
    </MemoryRouter>,
  )
}

const compare = async () => user.click(await screen.findByRole('link', { name: 'Compare and choose' }))

test('shows the server value until the user decides', async () => {
  await clash(['money'], theirs())
  expect(await screen.findByRole('link', { name: /Team dinner.*20\.00/ })).toBeInTheDocument()

  await compare()
  expect(within(await screen.findByRole('region', { name: 'In the group now' })).getByText('€20.00')).toBeVisible()
  expect(within(screen.getByRole('region', { name: 'Yours' })).getByText('€30.00')).toBeVisible()
})

test('"Use mine" sends a new edit, based on the version that was compared', async () => {
  await clash(['money'], theirs())
  await compare()
  await user.click(await screen.findByRole('button', { name: 'Use mine' }))

  expect(await screen.findByRole('link', { name: /Team dinner.*30\.00/ })).toBeInTheDocument()
  expect(await db.outbox.toArray()).toMatchObject([
    { action: 'update', baseVersion: 2, changes: { amountCents: 3000, shares: { [me]: 3000 } } },
  ])
  // The other person's description did not clash, so it is not touched.
  expect((await db.outbox.toArray())[0].changes).not.toHaveProperty('description')
  expect(await db.conflicts.count()).toBe(0)
})

test('"Keep this one" sends nothing', async () => {
  await clash(['money'], theirs())
  await compare()
  await user.click(await screen.findByRole('button', { name: 'Keep this one' }))

  expect(await screen.findByRole('link', { name: /Team dinner.*20\.00/ })).toBeInTheDocument()
  expect(await db.outbox.count()).toBe(0)
  expect(await db.conflicts.count()).toBe(0)
})

test('an edit to a deleted expense can come back as a new one', async () => {
  await clash(['deleted'], theirs({ deleted_at: '2026-12-27T10:00:00Z' }))
  await compare()
  await user.click(await screen.findByRole('button', { name: 'Add it as a new expense' }))

  expect(await screen.findByRole('link', { name: /Dinner.*30\.00/ })).toBeInTheDocument()
  const [entry] = await db.outbox.toArray()
  expect(entry).toMatchObject({ action: 'create', changes: { amountCents: 3000 } })
  expect(entry.recordId).not.toBe(expenseId)
})

test('the comparison follows newer changes from the server', async () => {
  await clash(['money'], theirs())
  await compare()
  await screen.findByRole('button', { name: 'Use mine' })
  await db.transaction('rw', db.expenses, db.outbox, () =>
    saveServerRecord(groupId, 'expense', theirs({ version: 3, deleted_at: '2026-12-27T10:00:00Z' })),
  )
  expect(await screen.findByRole('button', { name: 'Add it as a new expense' })).toBeInTheDocument()
})
