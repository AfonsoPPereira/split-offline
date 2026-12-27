import type { ApiExpense, ApiSettlement } from '../api/client'
import { db, type OutboxEntry, type RecordType } from '../db/db'
import { toExpense, toSettlement } from './wire'

/**
 * Stores the server's copy of a record, with the changes still waiting in the outbox on top:
 * the user keeps seeing their own edits. Must run in a transaction.
 */
export async function saveServerRecord(
  groupId: string,
  recordType: RecordType,
  row: ApiExpense | ApiSettlement,
): Promise<void> {
  const pending = await db.outbox.where({ recordId: row.id }).sortBy('seq')
  if (recordType === 'expense') {
    await db.expenses.put(withPending(toExpense(groupId, row as ApiExpense), pending))
  } else {
    await db.settlements.put(withPending(toSettlement(groupId, row as ApiSettlement), pending))
  }
}

function withPending<T extends { deletedAt: string | null }>(record: T, pending: OutboxEntry[]): T {
  return pending.reduce<T>(
    (result, entry) => ({
      ...result,
      ...entry.changes,
      deletedAt: entry.action === 'delete' ? (result.deletedAt ?? new Date().toISOString()) : result.deletedAt,
    }),
    record,
  )
}
