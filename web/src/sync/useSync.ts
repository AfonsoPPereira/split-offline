import { useEffect } from 'react'
import { syncGroups } from './groups'

/** Background sync does not exist in every browser, so sync when the app opens, gets focus or comes back online. */
export function useSync(): void {
  useEffect(() => {
    const run = () => {
      // Being offline is normal here. The next event tries again.
      syncGroups().catch((error: unknown) => console.info('Sync postponed:', error))
    }
    run()
    window.addEventListener('online', run)
    window.addEventListener('focus', run)
    return () => {
      window.removeEventListener('online', run)
      window.removeEventListener('focus', run)
    }
  }, [])
}
