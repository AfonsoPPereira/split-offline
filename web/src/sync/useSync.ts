import { liveQuery } from 'dexie'
import { useEffect } from 'react'
import { db } from '../db/db'
import { sync } from './engine'

const RETRY_MS = 30_000

/**
 * Background sync does not exist in every browser, so sync when the app opens, gets focus,
 * comes back online or has a new change. The timer covers connections that fail without an event.
 */
export function useSync(): void {
  useEffect(() => {
    const run = () => void sync()
    let lastSeq = 0
    const outbox = liveQuery(() => db.outbox.orderBy('seq').last()).subscribe((entry) => {
      if (entry && entry.seq > lastSeq) run()
      lastSeq = entry?.seq ?? lastSeq
    })
    const timer = setInterval(async () => {
      if ((await db.outbox.count()) > 0) run()
    }, RETRY_MS)

    run()
    window.addEventListener('online', run)
    window.addEventListener('focus', run)
    return () => {
      outbox.unsubscribe()
      clearInterval(timer)
      window.removeEventListener('online', run)
      window.removeEventListener('focus', run)
    }
  }, [])
}
