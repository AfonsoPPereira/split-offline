import { expect, test } from 'vitest'
import { createGroup } from './db/actions'
import { db } from './db/db'
import { startSession } from './session'

const ana = { id: 'ana', email: 'ana@example.com', name: 'Ana' }

test('signing in again keeps the data on the device', async () => {
  await startSession(ana)
  await createGroup('Trip', 'EUR')
  await startSession(ana)
  expect(await db.groups.count()).toBe(1)
})

test('another account never sees data left on the device', async () => {
  await startSession(ana)
  await createGroup('Trip', 'EUR')
  await startSession({ ...ana, id: 'rui' })
  expect(await db.groups.count()).toBe(0)
  expect(await db.profile.toArray()).toHaveLength(1)
})
