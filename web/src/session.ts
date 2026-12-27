import { api, type Account } from './api/client'
import { db } from './db/db'

/** One account per device: data of another account must never be mixed in. */
export async function startSession(account: Account): Promise<void> {
  const previous = await db.profile.toCollection().first()
  if (previous && previous.id !== account.id) await clearDevice()
  await db.profile.put({ id: account.id, email: account.email, name: account.name })
}

export async function clearDevice(): Promise<void> {
  await db.transaction('rw', db.tables, () => Promise.all(db.tables.map((table) => table.clear())))
}

export async function signOut(): Promise<void> {
  await api.signOut()
  await clearDevice()
}

export async function deleteAccount(password: string): Promise<void> {
  await api.deleteAccount(password)
  await clearDevice()
}
