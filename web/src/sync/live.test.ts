import { expect, test } from 'vitest'
import { db } from '../db/db'
import { isNews } from './live'

const message = { group_id: 'g', revision: 5, members_changed: false }

test('only messages about unseen changes start a sync', async () => {
  expect(await isNews(message)).toBe(true) // A group this device has not seen yet.

  await db.groups.add({ id: 'g', name: 'Trip', currency: 'EUR', isNew: 0, revision: 4 })
  expect(await isNews(message)).toBe(true)

  await db.groups.update('g', { revision: 5 })
  expect(await isNews(message)).toBe(false)
  expect(await isNews({ ...message, members_changed: true })).toBe(true)
})
