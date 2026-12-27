import { api } from '../api/client'
import { db } from '../db/db'
import { saveServerRecord } from './records'

export async function pullGroup(groupId: string): Promise<void> {
  for (;;) {
    const after = (await db.groups.get(groupId))?.revision ?? 0
    const page = await api.changes(groupId, after)

    // The records and the revision change together: after a crash, the same page is simply pulled again.
    await db.transaction('rw', db.groups, db.expenses, db.settlements, db.outbox, async () => {
      const current = (await db.groups.get(groupId))?.revision ?? 0
      if (current > after) return // Another tab was faster, with newer data.
      for (const row of page.expenses) await saveServerRecord(groupId, 'expense', row)
      for (const row of page.settlements) await saveServerRecord(groupId, 'settlement', row)
      await db.groups.update(groupId, { revision: page.revision })
    })
    if (!page.more) return
  }
}
