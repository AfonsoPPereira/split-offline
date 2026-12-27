import { createConsumer } from '@rails/actioncable'
import { db } from '../db/db'

interface ChangeMessage {
  group_id: string
  revision: number
  members_changed: boolean
}

/** Calls `onChange` when a group has something that is not on this device yet. */
export function listenForChanges(onChange: () => void): () => void {
  const consumer = createConsumer('/api/cable')
  consumer.subscriptions.create('ChangesChannel', {
    // Messages sent while disconnected are lost, so every (re)connection starts with a sync.
    connected: onChange,
    received: async (message: ChangeMessage) => {
      if (await isNews(message)) onChange()
    },
  })
  return () => consumer.disconnect()
}

/** The device that made a change gets the message too, and has nothing to do. */
export async function isNews({ group_id, revision, members_changed }: ChangeMessage): Promise<boolean> {
  const group = await db.groups.get(group_id)
  return members_changed || !group || group.revision < revision
}
