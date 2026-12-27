import Dexie, { type EntityTable, type Table } from 'dexie'
import type { Shares } from '../domain/money'

/** The signed-in user, kept on the device so that the app opens without a connection. */
export interface Profile {
  id: string
  email: string
  name: string
}

export interface Group {
  id: string
  name: string
  currency: string
  /** 1 while the server does not know this group yet. A number, because IndexedDB cannot index booleans. */
  isNew: 0 | 1
}

export interface Member {
  groupId: string
  userId: string
  name: string
  /** False for people who left. Old expenses still mention them. */
  active: boolean
}

export type SplitMode = 'equal' | 'exact'

export interface Expense {
  id: string
  groupId: string
  payerId: string
  description: string
  amountCents: number
  splitMode: SplitMode
  shares: Shares
  /** Calendar date, YYYY-MM-DD. Not a timestamp: a dinner on the 5th stays on the 5th everywhere. */
  spentOn: string
  /** Deleted rows are kept, so that other devices can learn about the deletion. */
  deletedAt: string | null
}

export interface Settlement {
  id: string
  groupId: string
  fromId: string
  toId: string
  amountCents: number
  settledOn: string
  deletedAt: string | null
}

export class AppDatabase extends Dexie {
  profile!: EntityTable<Profile, 'id'>
  groups!: EntityTable<Group, 'id'>
  members!: Table<Member, [string, string]>
  expenses!: EntityTable<Expense, 'id'>
  settlements!: EntityTable<Settlement, 'id'>

  constructor(name = 'split-offline') {
    super(name)
    // Once released, never edit a version: add the next one, so that existing devices can upgrade.
    this.version(1).stores({
      profile: 'id',
      groups: 'id, isNew',
      members: '[groupId+userId], groupId',
      expenses: 'id, groupId',
      settlements: 'id, groupId',
    })
  }
}

export const db = new AppDatabase()
