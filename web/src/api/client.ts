import type { ConflictField } from '../db/db'

export interface Account {
  id: string
  email: string
  name: string
}

export interface ApiMember {
  user_id: string
  name: string
  role: 'owner' | 'member'
  active: boolean
}

export interface ApiGroup {
  id: string
  name: string
  currency: string
  members: ApiMember[]
}

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly details: Record<string, string[]>

  constructor(status: number, code: string, details: Record<string, string[]> = {}) {
    super(`${status} ${code}`)
    this.status = status
    this.code = code
    this.details = details
  }
}

/** No answer from the server: offline, a timeout, or a proxy in the way. Always safe to try again. */
export class NetworkError extends Error {}

const TIMEOUT_MS = 15_000

export async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let response: Response
  let text: string
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: method === 'GET' ? undefined : JSON.stringify(body ?? {}),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    text = await response.text()
  } catch (cause) {
    throw new NetworkError('No connection to the server', { cause })
  }

  let data
  try {
    data = text ? JSON.parse(text) : undefined
  } catch {
    // For example the login page of a hotel's Wi-Fi.
    throw new NetworkError('Unexpected answer from the server')
  }
  if (!response.ok) throw new ApiError(response.status, data?.error ?? 'unknown', data?.details)
  return data as T
}

export interface ApiExpense {
  id: string
  payer_id: string
  description: string
  amount_cents: number
  split_mode: 'equal' | 'exact'
  shares: Record<string, number>
  spent_on: string
  version: number
  deleted_at: string | null
}

export interface ApiSettlement {
  id: string
  from_id: string
  to_id: string
  amount_cents: number
  settled_on: string
  version: number
  deleted_at: string | null
}

export interface ApiMutation {
  mutation_id: string
  type: string
  record_id: string
  base_version: number
  changes: Record<string, unknown>
}

export type ApiResult = { mutation_id: string } & (
  | { status: 'applied'; version: number }
  | { status: 'conflict'; fields: ConflictField[]; record: ApiExpense }
  | { status: 'rejected'; error: string; record?: ApiExpense | ApiSettlement | null }
)

export interface ApiChanges {
  expenses: ApiExpense[]
  settlements: ApiSettlement[]
  revision: number
  more: boolean
}

/** The accounts that anyone may use. Missing outside the public demo. */
export interface Demo {
  password: string
  people: { name: string; email: string }[]
}

export const api = {
  demo: () => request<Demo | undefined>('GET', '/demo'),
  changes: (groupId: string, after: number) =>
    request<ApiChanges>('GET', `/groups/${groupId}/changes?after=${after}`),
  push: (groupId: string, mutations: ApiMutation[]) =>
    request<{ results: ApiResult[]; revision: number }>('POST', `/groups/${groupId}/sync`, { mutations }),
  signUp: (account: { email: string; password: string; name: string }) =>
    request<Account>('POST', '/account', { account }),
  signIn: (session: { email: string; password: string }) => request<Account>('POST', '/session', { session }),
  signOut: () => request<void>('DELETE', '/session'),
  deleteAccount: (password: string) => request<void>('DELETE', '/account', { password }),
  groups: () => request<ApiGroup[]>('GET', '/groups'),
  createGroup: (group: { id: string; name: string; currency: string }) =>
    request<ApiGroup>('POST', '/groups', { group }),
  createInvite: (groupId: string) => request<{ token: string }>('POST', `/groups/${groupId}/invites`),
  acceptInvite: (token: string) => request<{ group_id: string }>('POST', '/invites/accept', { token }),
}

/** A sentence for the user. */
export function errorMessage(error: unknown): string {
  if (error instanceof NetworkError) return 'No connection to the server. Try again when you are online.'
  if (error instanceof ApiError) {
    if (error.code === 'wrong_credentials') return 'Wrong email or password.'
    if (error.code === 'wrong_password') return 'Wrong password.'
    if (error.code === 'demo_account') return 'Demo accounts cannot be deleted. They start over every day.'
    if (error.status === 404) return 'This link is not valid any more. Ask for a new one.'
    if (error.status === 429) return 'Too many attempts. Wait a few minutes.'
    const details = Object.entries(error.details).map(([field, messages]) => `${field} ${messages[0]}`)
    if (details.length > 0) return `${details.join(', ')}.`
  }
  return 'Something went wrong. Try again.'
}
