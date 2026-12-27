import { db } from '../db/db'

export async function signInAs(name: string): Promise<string> {
  const id = crypto.randomUUID()
  await db.profile.put({ id, name, email: `${name.toLowerCase()}@example.com` })
  return id
}

/** Members normally come from the server, after they accept an invite. */
export async function addMembers(groupId: string, ...names: string[]): Promise<string[]> {
  const members = names.map((name) => ({ groupId, userId: crypto.randomUUID(), name, active: true }))
  await db.members.bulkAdd(members)
  return members.map(({ userId }) => userId)
}
