import { isValidAmount, sharesMatchTotal, splitEqually, type Shares } from '../domain/money'
import { db, type Expense, type Settlement, type SplitMode } from './db'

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
    await db.groups.add({ id, name, currency, isNew: 1 })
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
    deletedAt: null,
  }
  await db.expenses.add(expense)
  return expense.id
}

export async function updateExpense(id: string, input: ExpenseInput): Promise<void> {
  const fields = expenseFields(input)
  await db.expenses.update(id, (expense) => {
    Object.assign(expense, fields)
  })
}

export async function deleteExpense(id: string): Promise<void> {
  await db.expenses.update(id, { deletedAt: new Date().toISOString() })
}

export async function addSettlement(groupId: string, input: SettlementInput): Promise<string> {
  if (!isValidAmount(input.amountCents)) throw new RangeError('Invalid amount')
  if (input.fromId === input.toId) throw new RangeError('A payment needs two different people')
  const settlement: Settlement = { ...input, id: crypto.randomUUID(), groupId, deletedAt: null }
  await db.settlements.add(settlement)
  return settlement.id
}

export async function deleteSettlement(id: string): Promise<void> {
  await db.settlements.update(id, { deletedAt: new Date().toISOString() })
}
