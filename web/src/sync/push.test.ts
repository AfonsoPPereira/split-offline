import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { NetworkError } from '../api/client'
import { addExpense, createGroup, deleteExpense, updateExpense, type ExpenseInput } from '../db/actions'
import { db } from '../db/db'
import { signInAs } from '../test/data'
import { stubOffline, stubPush } from '../test/server'
import { pushGroup } from './push'

let groupId: string
let input: ExpenseInput

beforeEach(async () => {
  const me = await signInAs('Ana')
  groupId = await createGroup('Trip', 'EUR')
  input = {
    payerId: me,
    description: 'Dinner',
    amountCents: 1000,
    splitMode: 'equal',
    shares: { [me]: 1000 },
    spentOn: '2026-12-27',
  }
})

afterEach(() => vi.unstubAllGlobals())

const applied = (version: number) => ({ status: 'applied', version }) as const

describe('the outbox', () => {
  test('gets the change in the same transaction as the record', async () => {
    const id = await addExpense(groupId, input)
    expect(await db.outbox.toArray()).toMatchObject([
      { recordId: id, action: 'create', baseVersion: 0, changes: { amountCents: 1000 } },
    ])
  })

  test('joins edits that were never sent', async () => {
    const id = await addExpense(groupId, input)
    await updateExpense(id, { ...input, description: 'Lunch' })
    expect(await db.outbox.toArray()).toMatchObject([{ action: 'create', changes: { description: 'Lunch' } }])
  })

  test('forgets an expense that was created and deleted before a sync', async () => {
    await deleteExpense(await addExpense(groupId, input))
    expect(await db.outbox.count()).toBe(0)
    expect(await db.expenses.count()).toBe(0)
  })

  test('sends only the changed fields, and the amount together with its split', async () => {
    const id = await addExpense(groupId, input)
    await db.outbox.clear()
    await updateExpense(id, { ...input, amountCents: 500 })
    const [entry] = await db.outbox.toArray()
    expect(Object.keys(entry.changes).sort()).toEqual(['amountCents', 'shares', 'splitMode'])
  })

  test('stays empty when nothing changed', async () => {
    const id = await addExpense(groupId, input)
    await db.outbox.clear()
    await updateExpense(id, input)
    expect(await db.outbox.count()).toBe(0)
  })
})

describe('pushGroup', () => {
  test('sends the change and stores the new version', async () => {
    const id = await addExpense(groupId, input)
    const batches = stubPush(() => applied(1))
    await pushGroup(groupId)

    expect(batches).toHaveLength(1)
    expect(batches[0][0]).toMatchObject({ type: 'expense.create', record_id: id, changes: { amount_cents: 1000 } })
    expect(await db.outbox.count()).toBe(0)
    expect((await db.expenses.get(id))?.version).toBe(1)
  })

  test('retries with identical content after a lost connection, even if the user kept editing', async () => {
    const id = await addExpense(groupId, input)
    stubOffline()
    await expect(pushGroup(groupId)).rejects.toBeInstanceOf(NetworkError)
    const [sent] = await db.outbox.toArray()
    await updateExpense(id, { ...input, description: 'Lunch' })

    const batches = stubPush((mutation) => applied(mutation.base_version + 1))
    await pushGroup(groupId)

    expect(batches).toHaveLength(2)
    expect(batches[0][0]).toMatchObject({ mutation_id: sent.mutationId, changes: { description: 'Dinner' } })
    expect(batches[1][0]).toMatchObject({
      type: 'expense.update',
      base_version: 1,
      changes: { description: 'Lunch' },
    })
    expect(await db.expenses.get(id)).toMatchObject({ description: 'Lunch', version: 2 })
  })

  test('keeps the old base version when someone else changed the record in between', async () => {
    const id = await addExpense(groupId, input)
    stubOffline()
    await pushGroup(groupId).catch(() => {})
    await updateExpense(id, { ...input, description: 'Lunch' })

    const batches = stubPush(() => applied(3))
    await pushGroup(groupId)
    expect(batches[1][0].base_version).toBe(0)
  })

  test('goes back to the server version after a refusal, and tells the user', async () => {
    const id = await addExpense(groupId, input)
    stubPush(() => ({ status: 'rejected', error: 'not today', record: null }))
    await pushGroup(groupId)

    expect(await db.expenses.get(id)).toBeUndefined()
    expect(await db.issues.toArray()).toMatchObject([{ recordId: id, message: 'not today' }])
  })
})
