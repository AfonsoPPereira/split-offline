import type { Shares } from '../domain/money'
import { addExpense, updateExpense, type ExpenseInput } from './actions'
import { db, type Conflict, type Expense } from './db'

export function toInput(expense: Expense): ExpenseInput {
  const { payerId, description, amountCents, splitMode, shares, spentOn } = expense
  return { payerId, description, amountCents, splitMode, shares, spentOn }
}

/** The current version with this person's values in the fields that clashed, and only in those. */
export function withMine(current: Expense, conflict: Conflict): ExpenseInput {
  const { mine, fields } = conflict
  const result = toInput(current)
  if (fields.includes('description')) result.description = mine.description
  if (fields.includes('payer_id')) result.payerId = mine.payerId
  if (fields.includes('spent_on')) result.spentOn = mine.spentOn
  if (fields.includes('money')) {
    result.amountCents = mine.amountCents
    result.splitMode = mine.splitMode
    result.shares = mine.shares satisfies Shares
  }
  return result
}

export async function keepTheirs(conflict: Conflict): Promise<void> {
  await db.conflicts.delete(conflict.recordId)
}

/** A normal edit, based on the version on screen: if someone was faster again, the server asks again. */
export async function chooseMine(conflict: Conflict): Promise<void> {
  await db.transaction('rw', db.expenses, db.outbox, db.conflicts, async () => {
    const current = await db.expenses.get(conflict.recordId)
    if (current && !current.deletedAt) await updateExpense(current.id, withMine(current, conflict))
    await db.conflicts.delete(conflict.recordId)
  })
}

/** A deleted record stays deleted for everyone, so the edit comes back as a new expense. */
export async function restoreAsNew(conflict: Conflict): Promise<void> {
  await db.transaction('rw', db.expenses, db.outbox, db.conflicts, async () => {
    await addExpense(conflict.groupId, conflict.mine)
    await db.conflicts.delete(conflict.recordId)
  })
}
