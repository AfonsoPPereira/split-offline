import Dexie, { type EntityTable, type Table } from 'dexie'
import type { Shares } from '../domain/money'

export interface Group {
  id: string
  name: string
  currency: string
}

export interface Member {
  groupId: string
  userId: string
  name: string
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
  groups!: EntityTable<Group, 'id'>
  members!: Table<Member, [string, string]>
  expenses!: EntityTable<Expense, 'id'>
  settlements!: EntityTable<Settlement, 'id'>

  constructor(name = 'split-offline') {
    super(name)
    // Never edit a released version: add the next one, so that existing devices can upgrade.
    this.version(1).stores({
      groups: 'id',
      members: '[groupId+userId], groupId',
      expenses: 'id, groupId',
      settlements: 'id, groupId',
    })
  }
}

export const db = new AppDatabase()
