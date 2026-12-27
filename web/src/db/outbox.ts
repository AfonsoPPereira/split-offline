import { db, type Expense, type OutboxEntry, type RecordType, type Settlement } from './db'

/**
 * Adds a change to the outbox. Must run in the transaction that changes the record, so that
 * neither exists without the other. Several edits to one record become a single entry.
 */
export async function queue(
  recordType: RecordType,
  record: Expense | Settlement,
  action: OutboxEntry['action'],
  changes: OutboxEntry['changes'] = {},
): Promise<void> {
  const last = (await db.outbox.where({ recordId: record.id }).sortBy('seq')).at(-1)

  if (last && !last.frozen && action !== 'create') {
    if (action === 'update') {
      await db.outbox.put({ ...last, changes: { ...last.changes, ...changes } })
    } else if (last.action === 'create') {
      // Created and deleted before anyone else saw it: there is nothing to tell the server.
      await db.outbox.delete(last.seq)
      await (recordType === 'expense' ? db.expenses : db.settlements).delete(record.id)
    } else {
      await db.outbox.put({ ...last, action, changes: {} })
    }
    return
  }

  await db.outbox.add({
    mutationId: crypto.randomUUID(),
    groupId: record.groupId,
    recordType,
    recordId: record.id,
    action,
    baseVersion: record.version,
    changes,
    frozen: false,
  })
}

/**
 * The next entries to send, frozen from now on. Only the oldest entry of each record: the next
 * one needs the version that this one produces.
 */
export async function takeBatch(groupId: string, limit = 100): Promise<OutboxEntry[]> {
  return db.transaction('rw', db.outbox, async () => {
    const oldest = new Map<string, OutboxEntry>()
    for (const entry of await db.outbox.where({ groupId }).sortBy('seq')) {
      if (!oldest.has(entry.recordId)) oldest.set(entry.recordId, { ...entry, frozen: true })
    }
    const batch = [...oldest.values()].slice(0, limit)
    await db.outbox.bulkPut(batch)
    return batch
  })
}
