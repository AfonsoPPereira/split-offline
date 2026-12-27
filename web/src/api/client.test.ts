import { afterEach, expect, test, vi } from 'vitest'
import { ApiError, api, errorMessage, NetworkError } from './client'

afterEach(() => vi.unstubAllGlobals())

const answer = (body: string, status = 200) => vi.stubGlobal('fetch', async () => new Response(body, { status }))

test('reports a failed connection as a network error', async () => {
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')))
  await expect(api.groups()).rejects.toBeInstanceOf(NetworkError)
})

test('treats a Wi-Fi login page as being offline, not as an empty answer', async () => {
  answer('<html>Welcome to the hotel</html>')
  await expect(api.groups()).rejects.toBeInstanceOf(NetworkError)
})

test('explains validation errors', async () => {
  answer(JSON.stringify({ error: 'invalid', details: { email: ['has already been taken'] } }), 422)
  const error = await api.groups().catch((e: unknown) => e)
  expect(error).toBeInstanceOf(ApiError)
  expect(errorMessage(error)).toBe('email has already been taken.')
})
