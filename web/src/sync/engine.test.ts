import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { addExpense, createGroup } from '../db/actions'
import { db } from '../db/db'
import { signInAs } from '../test/data'
import { sync } from './engine'

let me: string
let groupId: string

beforeEach(async () => {
  me = await signInAs('Ana')
  groupId = await createGroup('Trip', 'EUR')
  await addExpense(groupId, {
    payerId: me,
    description: 'Dinner',
    amountCents: 1000,
    splitMode: 'equal',
    shares: { [me]: 1000 },
    spentOn: '2026-12-27',
  })
})

afterEach(() => vi.unstubAllGlobals())

test('creates a group made offline before sending its expenses', async () => {
  const calls: string[] = []
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    calls.push(`${init.method} ${url}`)
    if (url === '/api/groups') return Response.json(init.method === 'GET' ? [] : {})
    if (url.includes('/changes')) return Response.json({ expenses: [], settlements: [], revision: 1, more: false })
    return Response.json({
      results: JSON.parse(String(init.body)).mutations.map((mutation: { mutation_id: string }) => ({
        mutation_id: mutation.mutation_id,
        status: 'applied',
        version: 1,
      })),
    })
  })
  await sync()

  expect(calls.slice(0, 3)).toEqual(['POST /api/groups', 'GET /api/groups', `POST /api/groups/${groupId}/sync`])
  expect(await db.outbox.count()).toBe(0)
})

test('keeps the changes of a former member and stops sending them', async () => {
  let pushes = 0
  vi.stubGlobal('fetch', async (url: string) => {
    if (url === '/api/groups') return Response.json([])
    pushes += 1
    return Response.json({ error: 'membership_ended' }, { status: 403 })
  })
  await sync()
  await sync()

  expect(pushes).toBe(1)
  expect((await db.groups.get(groupId))?.accessEnded).toBe(true)
  expect(await db.outbox.count()).toBe(1)
})

test('loses nothing when the session ended', async () => {
  vi.stubGlobal('fetch', async () => Response.json({ error: 'unauthenticated' }, { status: 401 }))
  await sync()
  expect(await db.outbox.count()).toBe(1)
  expect(await db.expenses.count()).toBe(1)
})
