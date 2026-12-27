import { api, type ApiResult } from '../api/client'
import { db, type OutboxEntry } from '../db/db'
import { takeBatch } from '../db/outbox'
import { saveServerRecord } from './records'
import { toApiMutation } from './wire'

export async function pushGroup(groupId: string): Promise<void> {
  for (;;) {
    const batch = await takeBatch(groupId)
    if (batch.length === 0) return
    const { results } = await api.push(groupId, batch.map(toApiMutation))
    const byId = new Map(results.map((result) => [result.mutation_id, result]))

    await db.transaction('rw', db.expenses, db.settlements, db.outbox, db.issues, async () => {
      for (const entry of batch) {
        const result = byId.get(entry.mutationId)
        if (!result) throw new Error('The server did not answer every mutation')
        // Another tab may have handled the same answer already.
        if (await db.outbox.get(entry.seq)) await handleResult(entry, result)
      }
    })
  }
}

async function handleResult(entry: OutboxEntry, result: ApiResult): Promise<void> {
  await db.outbox.delete(entry.seq)
  if (result.status === 'applied') return handleApplied(entry, result.version)

  await db.issues.put({
    id: entry.mutationId,
    groupId: entry.groupId,
    recordType: entry.recordType,
    recordId: entry.recordId,
    action: entry.action,
    changes: entry.changes,
    message: result.error,
  })
  if (result.record) {
    await saveServerRecord(entry.groupId, entry.recordType, result.record)
  } else {
    // The server has no such record, so later edits to it cannot work either.
    await db.outbox.where({ recordId: entry.recordId }).delete()
    await tableOf(entry).delete(entry.recordId)
  }
}

async function handleApplied(entry: OutboxEntry, version: number): Promise<void> {
  // A gap means that someone else changed the record in between. Then the old base stays: the
  // server may ask an unnecessary question, but never overwrites a change this user has not seen.
  await db.outbox
    .where({ recordId: entry.recordId })
    .filter((later) => later.baseVersion === version - 1)
    .modify({ baseVersion: version })
  const record = await tableOf(entry).get(entry.recordId)
  if (record?.version === version - 1) await tableOf(entry).update(entry.recordId, { version })
}

function tableOf(entry: OutboxEntry) {
  return entry.recordType === 'expense' ? db.expenses : db.settlements
}
