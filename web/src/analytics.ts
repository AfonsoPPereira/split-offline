import { useEffect } from 'react'
import { matchPath, useLocation } from 'react-router'

const PUBLIC_SITE = 'split-offline.onrender.com'
const ENDPOINT = 'https://split-offline.goatcounter.com/count'

// Only these patterns are ever sent: real paths contain the IDs of groups and expenses.
const PAGES = [
  '/',
  '/privacy',
  '/account',
  '/join',
  '/groups/:groupId',
  '/groups/:groupId/expenses/new',
  '/groups/:groupId/expenses/:expenseId',
  '/groups/:groupId/conflicts/:recordId',
  '/groups/:groupId/settle',
]

export function usePageViews(): void {
  const { pathname } = useLocation()
  useEffect(() => {
    send({ p: PAGES.find((page) => matchPath(page, pathname)) ?? '/other', r: externalReferrer() })
  }, [pathname])
}

export function countEvent(name: string): void {
  send({ p: name, e: 'true' })
}

/** The previous page, unless it is from this app: that address could contain IDs. */
function externalReferrer(): string {
  return document.referrer.startsWith(location.origin) ? '' : document.referrer
}

/**
 * Calls GoatCounter directly instead of loading its script, so no third-party code runs next to
 * the user's data. Visits made offline are not counted.
 */
function send(params: Record<string, string>): void {
  if (location.hostname !== PUBLIC_SITE || navigator.webdriver) return

  // The random value stops browsers from reusing a cached answer.
  const query = new URLSearchParams({ ...params, s: String(screen.width), rnd: crypto.randomUUID() })
  fetch(`${ENDPOINT}?${query}`, {
    method: 'POST',
    mode: 'no-cors',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    keepalive: true,
  }).catch(() => {
    // Offline or blocked. Counting visits must never disturb the app.
  })
}
