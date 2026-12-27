import { useSyncExternalStore } from 'react'
import { ApiError, NetworkError } from '../api/client'
import { db } from '../db/db'
import { syncGroups } from './groups'
import { pullGroup } from './pull'
import { pushGroup } from './push'

export type SyncState = 'idle' | 'syncing' | 'offline' | 'signed-out' | 'error'

let state: SyncState = 'idle'
const listeners = new Set<() => void>()

function setState(next: SyncState): void {
  state = next
  listeners.forEach((listener) => listener())
}

export function useSyncState(): SyncState {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => state,
  )
}

let running: Promise<void> | null = null
let runAgain = false

/** Safe to call at any time. A call during a sync makes it run once more, to include the newest changes. */
export function sync(): Promise<void> {
  if (running) {
    runAgain = true
    return running
  }
  running = (async () => {
    do {
      runAgain = false
      await syncOnce()
    } while (runAgain)
  })().finally(() => {
    running = null
  })
  return running
}

async function syncOnce(): Promise<void> {
  setState('syncing')
  try {
    await syncGroups()
    let failed = false
    for (const group of await db.groups.toArray()) {
      if (group.accessEnded) continue
      try {
        await syncGroup(group.id)
      } catch (error) {
        // A problem in one group must not stop the others.
        if (!(error instanceof ApiError) || error.status === 401) throw error
        if (error.status === 403 || error.status === 404) await db.groups.update(group.id, { accessEnded: true })
        else failed = true
      }
    }
    setState(failed ? 'error' : 'idle')
  } catch (error) {
    if (error instanceof NetworkError) setState('offline')
    else if (error instanceof ApiError && error.status === 401) setState('signed-out')
    else {
      console.error('Sync failed', error)
      setState('error')
    }
  }
}

async function syncGroup(groupId: string): Promise<void> {
  await pushGroup(groupId)
  await pullGroup(groupId)
}
