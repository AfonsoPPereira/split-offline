import { expect, test } from 'vitest'
import { addExpense, addSettlement, createGroup, deleteExpense, updateExpense, type ExpenseInput } from './actions'
import { addMembers, signInAs } from '../test/data'
import { db } from './db'

async function setup() {
  await signInAs('Ana')
  const groupId = await createGroup('Trip', 'EUR')
  await addMembers(groupId, 'Rui', 'Marta')
  const ids = (await db.members.where({ groupId }).toArray()).map(({ userId }) => userId).sort()
  const input: ExpenseInput = {
    payerId: ids[0],
    description: 'Dinner',
    amountCents: 1000,
    splitMode: 'equal',
    shares: Object.fromEntries(ids.map((id) => [id, 0])),
    spentOn: '2026-12-27',
  }
  return { groupId, ids, input }
}

test('an equal split is calculated when saving', async () => {
  const { groupId, ids, input } = await setup()
  const id = await addExpense(groupId, input)
  expect((await db.expenses.get(id))?.shares).toEqual({ [ids[0]]: 334, [ids[1]]: 333, [ids[2]]: 333 })
})

test('changing the amount recalculates the shares', async () => {
  const { groupId, input } = await setup()
  const id = await addExpense(groupId, input)
  await updateExpense(id, { ...input, amountCents: 300 })
  expect(Object.values((await db.expenses.get(id))!.shares)).toEqual([100, 100, 100])
})

test('refuses exact shares that do not add up', async () => {
  const { groupId, ids, input } = await setup()
  await expect(
    addExpense(groupId, { ...input, splitMode: 'exact', shares: { [ids[0]]: 999 } }),
  ).rejects.toThrow('add up')
  expect(await db.expenses.count()).toBe(0)
})

test('a deleted expense stays in the database, marked as deleted', async () => {
  const { groupId, input } = await setup()
  const id = await addExpense(groupId, input)
  await db.outbox.clear() // As if it was synced.
  await deleteExpense(id)
  expect((await db.expenses.get(id))?.deletedAt).toBeTruthy()
})

test('refuses a payment to oneself', async () => {
  const { groupId, ids } = await setup()
  await expect(
    addSettlement(groupId, { fromId: ids[0], toId: ids[0], amountCents: 1, settledOn: '2026-12-27' }),
  ).rejects.toThrow('two different people')
})
