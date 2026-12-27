import { isValidAmount, sameMoney, sharesMatchTotal, splitEqually, type Shares } from '../domain/money'
import { db, type Expense, type ExpenseChanges, type Settlement, type SplitMode } from './db'
import { queue } from './outbox'

export interface ExpenseInput {
  payerId: string
  description: string
  amountCents: number
  splitMode: SplitMode
  /** Who takes part. The amounts are ignored when the split is equal. */
  shares: Shares
  spentOn: string
}

export interface SettlementInput {
  fromId: string
  toId: string
  amountCents: number
  settledOn: string
}

export async function createGroup(name: string, currency: string): Promise<string> {
  const id = crypto.randomUUID()
  await db.transaction('rw', db.profile, db.groups, db.members, async () => {
    const me = await currentProfile()
    await db.groups.add({ id, name, currency, isNew: 1, revision: 0 })
    await db.members.add({ groupId: id, userId: me.id, name: me.name, active: true })
  })
  return id
}

async function currentProfile() {
  const me = await db.profile.toCollection().first()
  if (!me) throw new Error('Not signed in')
  return me
}

/** The last check before money is stored, whatever the form did. */
function expenseFields(input: ExpenseInput): ExpenseInput {
  const shares =
    input.splitMode === 'equal' ? splitEqually(input.amountCents, Object.keys(input.shares)) : input.shares
  if (!isValidAmount(input.amountCents) || !sharesMatchTotal(input.amountCents, shares)) {
    throw new RangeError('Shares must add up to the total')
  }
  return {
    payerId: input.payerId,
    description: input.description.trim(),
    amountCents: input.amountCents,
    splitMode: input.splitMode,
    shares,
    spentOn: input.spentOn,
  }
}

export async function addExpense(groupId: string, input: ExpenseInput): Promise<string> {
  const expense: Expense = {
    ...expenseFields(input),
    id: crypto.randomUUID(),
    groupId,
    version: 0,
    deletedAt: null,
  }
  await db.transaction('rw', db.expenses, db.outbox, async () => {
    await db.expenses.add(expense)
    await queue('expense', expense, 'create', expenseFields(input))
  })
  return expense.id
}

export async function updateExpense(id: string, input: ExpenseInput): Promise<void> {
  const fields = expenseFields(input)
  await db.transaction('rw', db.expenses, db.outbox, async () => {
    const expense = await db.expenses.get(id)
    if (!expense) return
    const changes = changedFields(expense, fields)
    if (Object.keys(changes).length === 0) return
    await db.expenses.put({ ...expense, ...changes })
    await queue('expense', expense, 'update', changes)
  })
}

/** Only what changed is sent, so that edits to different fields can be merged. */
function changedFields(before: Expense, after: ExpenseInput): ExpenseChanges {
  const changes: ExpenseChanges = {}
  if (after.payerId !== before.payerId) changes.payerId = after.payerId
  if (after.description !== before.description) changes.description = after.description
  if (after.spentOn !== before.spentOn) changes.spentOn = after.spentOn
  // Amount and split count as one field, so shares always add up.
  if (!sameMoney(before, after)) {
    changes.amountCents = after.amountCents
    changes.splitMode = after.splitMode
    changes.shares = after.shares
  }
  return changes
}

export async function deleteExpense(id: string): Promise<void> {
  await db.transaction('rw', db.expenses, db.outbox, async () => {
    const expense = await db.expenses.get(id)
    if (!expense || expense.deletedAt) return
    await db.expenses.put({ ...expense, deletedAt: new Date().toISOString() })
    await queue('expense', expense, 'delete')
  })
}

export async function addSettlement(groupId: string, input: SettlementInput): Promise<string> {
  if (!isValidAmount(input.amountCents)) throw new RangeError('Invalid amount')
  if (input.fromId === input.toId) throw new RangeError('A payment needs two different people')
  const settlement: Settlement = { ...input, id: crypto.randomUUID(), groupId, version: 0, deletedAt: null }
  await db.transaction('rw', db.settlements, db.outbox, async () => {
    await db.settlements.add(settlement)
    const { fromId, toId, amountCents, settledOn } = input
    await queue('settlement', settlement, 'create', { fromId, toId, amountCents, settledOn })
  })
  return settlement.id
}

export async function deleteSettlement(id: string): Promise<void> {
  await db.transaction('rw', db.settlements, db.outbox, async () => {
    const settlement = await db.settlements.get(id)
    if (!settlement || settlement.deletedAt) return
    await db.settlements.put({ ...settlement, deletedAt: new Date().toISOString() })
    await queue('settlement', settlement, 'delete')
  })
}
