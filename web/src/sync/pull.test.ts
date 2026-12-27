import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { ApiExpense } from '../api/client'
import { createGroup, updateExpense } from '../db/actions'
import { db } from '../db/db'
import { signInAs } from '../test/data'
import { pullGroup } from './pull'

let me: string
let groupId: string

beforeEach(async () => {
  me = await signInAs('Ana')
  groupId = await createGroup('Trip', 'EUR')
})

afterEach(() => vi.unstubAllGlobals())

const row = (overrides: Partial<ApiExpense> = {}): ApiExpense => ({
  id: 'e1',
  payer_id: me,
  description: 'Dinner',
  amount_cents: 1000,
  split_mode: 'equal',
  shares: { [me]: 1000 },
  spent_on: '2026-12-27',
  version: 1,
  deleted_at: null,
  ...overrides,
})

/** Serves the pages in order and records which revisions were asked for. */
function stubPages(...pages: { expenses: ApiExpense[]; revision: number; more?: boolean }[]) {
  const asked: (string | null)[] = []
  vi.stubGlobal('fetch', async (url: string) => {
    asked.push(new URL(url, 'http://localhost').searchParams.get('after'))
    return Response.json({ settlements: [], more: false, ...pages.shift() })
  })
  return asked
}

test('a new device gets every page and remembers the revision', async () => {
  const asked = stubPages(
    { expenses: [row()], revision: 5, more: true },
    { expenses: [row({ id: 'e2' })], revision: 8 },
    { expenses: [], revision: 8 },
  )
  await pullGroup(groupId)
  await pullGroup(groupId)

  expect(asked).toEqual(['0', '5', '8'])
  expect(await db.expenses.count()).toBe(2)
})

test('deletions arrive', async () => {
  stubPages(
    { expenses: [row()], revision: 1 },
    { expenses: [row({ version: 2, deleted_at: '2026-12-27T10:00:00Z' })], revision: 2 },
  )
  await pullGroup(groupId)
  await pullGroup(groupId)
  expect((await db.expenses.get('e1'))?.deletedAt).toBeTruthy()
})

test("a pull never hides the user's own unsent edit, nor its base version", async () => {
  stubPages(
    { expenses: [row()], revision: 1 },
    { expenses: [row({ version: 2, spent_on: '2026-12-30' })], revision: 2 },
  )
  await pullGroup(groupId)
  const { payerId, amountCents, splitMode, shares, spentOn } = (await db.expenses.get('e1'))!
  await updateExpense('e1', { payerId, amountCents, splitMode, shares, spentOn, description: 'Lunch' })
  await pullGroup(groupId)

  expect(await db.expenses.get('e1')).toMatchObject({ description: 'Lunch', spentOn: '2026-12-30', version: 2 })
  expect(await db.outbox.toArray()).toMatchObject([{ baseVersion: 1, changes: { description: 'Lunch' } }])
})
