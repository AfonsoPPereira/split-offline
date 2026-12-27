import { vi } from 'vitest'
import type { ApiMutation, ApiResult } from '../api/client'

type Answer = (mutation: ApiMutation) => Omit<ApiResult, 'mutation_id'>

/** Answers every pushed mutation with `answer`, and records the batches. */
export function stubPush(answer: Answer) {
  const batches: ApiMutation[][] = []
  vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
    const { mutations } = JSON.parse(String(init.body)) as { mutations: ApiMutation[] }
    batches.push(mutations)
    const results = mutations.map((mutation) => ({ mutation_id: mutation.mutation_id, ...answer(mutation) }))
    return Response.json({ results, revision: 1 })
  })
  return batches
}

export function stubOffline() {
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')))
}
