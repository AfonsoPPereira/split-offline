import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { countEvent, usePageViews } from './analytics'

const fetchMock = vi.fn(() => Promise.resolve(new Response()))
const site = (hostname: string) => vi.stubGlobal('location', { hostname, origin: `https://${hostname}` })

beforeEach(() => {
  fetchMock.mockClear()
  vi.stubGlobal('fetch', fetchMock)
  site('split-offline.onrender.com')
})

afterEach(() => vi.unstubAllGlobals())

function Page() {
  usePageViews()
  return null
}

function visit(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Page />
    </MemoryRouter>,
  )
}

const sentUrls = () => (fetchMock.mock.calls as unknown as [string][]).map(([url]) => new URL(url))

test.each([
  ['/', '/'],
  ['/groups/secret-1', '/groups/:groupId'],
  ['/groups/secret-1/expenses/new', '/groups/:groupId/expenses/new'],
  ['/groups/secret-1/expenses/secret-2', '/groups/:groupId/expenses/:expenseId'],
  ['/join?x=secret-3#secret-token', '/join'],
  ['/secret-4', '/other'],
])('counts %s as %s, without IDs or tokens', (path, page) => {
  visit(path)
  expect(sentUrls()).toHaveLength(1)
  expect(sentUrls()[0].searchParams.get('p')).toBe(page)
  expect(sentUrls()[0].href).not.toContain('secret')
})

test('does not send addresses of this app as the referrer', () => {
  const referrer = vi.spyOn(document, 'referrer', 'get')
  referrer.mockReturnValue('https://split-offline.onrender.com/groups/secret-1')
  visit('/')
  referrer.mockReturnValue('https://github.com/')
  visit('/')
  referrer.mockRestore()
  expect(sentUrls().map((url) => url.searchParams.get('r'))).toEqual(['', 'https://github.com/'])
})

test('counts nothing outside the public site', () => {
  site('localhost')
  visit('/')
  countEvent('demo-alice')
  expect(fetchMock).not.toHaveBeenCalled()
})

test('ignores a failed connection', async () => {
  fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))
  countEvent('demo-alice') // An unhandled rejection would fail the test run.
  await Promise.resolve()
  expect(sentUrls()[0].searchParams.get('e')).toBe('true')
})
