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
  /** Everything up to this revision is on the device. */
  revision: number
  /** The server refuses this group: the user left it or was removed. */
  accessEnded?: boolean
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
  /** The last server version this row is based on. 0 until the server has it. */
  version: number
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
  version: number
  deletedAt: string | null
}

export type RecordType = 'expense' | 'settlement'
export type ExpenseChanges = Partial<
  Pick<Expense, 'payerId' | 'description' | 'amountCents' | 'splitMode' | 'shares' | 'spentOn'>
>
export type SettlementChanges = Partial<Pick<Settlement, 'fromId' | 'toId' | 'amountCents' | 'settledOn'>>

/** A change that the server has not confirmed yet. */
export interface OutboxEntry {
  seq: number
  mutationId: string
  groupId: string
  recordType: RecordType
  recordId: string
  action: 'create' | 'update' | 'delete'
  baseVersion: number
  changes: ExpenseChanges & SettlementChanges
  /**
   * True from the first attempt to send it. The server may have applied it even if no answer
   * came back, so a retry must be identical. Later edits go into a new entry.
   */
  frozen: boolean
}

/** A change that the server refused. Kept until the user has seen it. */
export interface Issue {
  id: string
  groupId: string
  recordType: RecordType
  recordId: string
  action: OutboxEntry['action']
  changes: OutboxEntry['changes']
  message: string
}

/** Fields as the server groups them: the amount and its split are one field, `money`. */
export type ConflictField = 'money' | 'payer_id' | 'description' | 'spent_on' | 'deleted'

/** An edit that clashed with someone else's. Waits until the user chooses. */
export interface Conflict {
  recordId: string
  groupId: string
  fields: ConflictField[]
  /** The whole expense as this user had it, to be able to restore it after a deletion. */
  mine: Required<ExpenseChanges>
}

export class AppDatabase extends Dexie {
  profile!: EntityTable<Profile, 'id'>
  groups!: EntityTable<Group, 'id'>
  members!: Table<Member, [string, string]>
  expenses!: EntityTable<Expense, 'id'>
  settlements!: EntityTable<Settlement, 'id'>
  outbox!: EntityTable<OutboxEntry, 'seq'>
  issues!: EntityTable<Issue, 'id'>
  conflicts!: EntityTable<Conflict, 'recordId'>

  constructor(name = 'split-offline') {
    super(name)
    // Once released, never edit a version: add the next one, so that existing devices can upgrade.
    this.version(1).stores({
      profile: 'id',
      groups: 'id, isNew',
      members: '[groupId+userId], groupId',
      expenses: 'id, groupId',
      settlements: 'id, groupId',
      outbox: '++seq, groupId, recordId',
      issues: 'id, groupId',
      conflicts: 'recordId, groupId',
    })
  }
}

export const db = new AppDatabase()
