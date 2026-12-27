import { api, type ApiGroup } from '../api/client'
import { db } from '../db/db'

/** Sends groups created offline, then refreshes the list of groups and members. */
export async function syncGroups(): Promise<void> {
  for (const { id, name, currency } of await db.groups.where({ isNew: 1 }).toArray()) {
    await api.createGroup({ id, name, currency })
    await db.groups.update(id, { isNew: 0 })
  }
  await saveGroups(await api.groups())
}

async function saveGroups(groups: ApiGroup[]): Promise<void> {
  await db.transaction('rw', db.groups, db.members, async () => {
    for (const { id, name, currency, members } of groups) {
      const revision = (await db.groups.get(id))?.revision ?? 0
      await db.groups.put({ id, name, currency, isNew: 0, revision })
      await db.members.bulkPut(
        members.map((member) => ({
          groupId: id,
          userId: member.user_id,
          name: member.name,
          active: member.active,
        })),
      )
    }
  })
}
