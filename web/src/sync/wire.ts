import type { ApiExpense, ApiMutation, ApiSettlement } from '../api/client'
import type { Expense, OutboxEntry, Settlement } from '../db/db'

const FIELD_NAMES = {
  payerId: 'payer_id',
  description: 'description',
  amountCents: 'amount_cents',
  splitMode: 'split_mode',
  shares: 'shares',
  spentOn: 'spent_on',
  fromId: 'from_id',
  toId: 'to_id',
  settledOn: 'settled_on',
} as const satisfies Record<keyof OutboxEntry['changes'], string>

export function toApiMutation(entry: OutboxEntry): ApiMutation {
  return {
    mutation_id: entry.mutationId,
    type: `${entry.recordType}.${entry.action}`,
    record_id: entry.recordId,
    base_version: entry.baseVersion,
    changes: Object.fromEntries(
      Object.entries(entry.changes).map(([field, value]) => [FIELD_NAMES[field as keyof typeof FIELD_NAMES], value]),
    ),
  }
}

export function toExpense(groupId: string, row: ApiExpense): Expense {
  return {
    id: row.id,
    groupId,
    payerId: row.payer_id,
    description: row.description,
    amountCents: row.amount_cents,
    splitMode: row.split_mode,
    shares: row.shares,
    spentOn: row.spent_on,
    version: row.version,
    deletedAt: row.deleted_at,
  }
}

export function toSettlement(groupId: string, row: ApiSettlement): Settlement {
  return {
    id: row.id,
    groupId,
    fromId: row.from_id,
    toId: row.to_id,
    amountCents: row.amount_cents,
    settledOn: row.settled_on,
    version: row.version,
    deletedAt: row.deleted_at,
  }
}
