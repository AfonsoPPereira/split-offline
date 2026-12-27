import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router'
import { db } from '../db/db'
import { useSyncState } from '../sync/engine'

export function SyncStatus({ groupId }: { groupId: string }) {
  const state = useSyncState()
  const group = useLiveQuery(() => db.groups.get(groupId), [groupId])
  const pending = useLiveQuery(() => db.outbox.where({ groupId }).count(), [groupId]) ?? 0
  const waiting = pending + (group?.isNew ?? 0)
  const changes = waiting === 1 ? '1 change' : `${waiting} changes`

  if (group?.accessEnded) {
    return (
      <p role="alert">
        You are not in this group any more. {waiting > 0 && `${changes} made on this device could not be sent.`}
      </p>
    )
  }
  if (state === 'signed-out') {
    return (
      <p role="alert">
        Your session ended. {waiting > 0 && `${changes} are safe on this device. `}
        <Link to="/account">Sign in again</Link> to sync.
      </p>
    )
  }
  return (
    <p role="status" className="muted">
      {state === 'offline' && 'Offline. '}
      {state === 'error' && 'The server has a problem. Trying again soon. '}
      {waiting > 0 ? `${changes} waiting to sync.` : state === 'idle' ? 'Synced.' : ''}
    </p>
  )
}
