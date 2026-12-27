import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { calculateBalances } from '../domain/money'
import { db, type Expense, type Group, type Member, type Settlement } from './db'

export interface GroupData {
  group: Group
  /** People in the group now. */
  members: Member[]
  allMembers: Member[]
  /** The current ones, plus former members who still owe or are owed money. */
  people: Member[]
  expenses: Expense[]
  settlements: Settlement[]
  balances: Map<string, number>
  nameOf: (userId: string) => string
}

/** Everything a group screen shows. `undefined` while loading, `null` when the group does not exist. */
export function useGroup(groupId: string): GroupData | null | undefined {
  const rows = useLiveQuery(
    () =>
      db.transaction('r', db.groups, db.members, db.expenses, db.settlements, async () => {
        const group = await db.groups.get(groupId)
        if (!group) return null
        const [members, expenses, settlements] = await Promise.all([
          db.members.where({ groupId }).sortBy('name'),
          db.expenses.where({ groupId }).filter((row) => !row.deletedAt).toArray(),
          db.settlements.where({ groupId }).filter((row) => !row.deletedAt).toArray(),
        ])
        return { group, members, expenses, settlements }
      }),
    [groupId],
  )

  return useMemo(() => {
    if (!rows) return rows
    const names = new Map(rows.members.map(({ userId, name }) => [userId, name]))
    const balances = calculateBalances([...names.keys()], rows.expenses, rows.settlements)
    return {
      ...rows,
      members: rows.members.filter(({ active }) => active),
      allMembers: rows.members,
      people: rows.members.filter(({ active, userId }) => active || balances.get(userId) !== 0),
      expenses: rows.expenses.sort((a, b) => b.spentOn.localeCompare(a.spentOn)),
      balances,
      nameOf: (userId: string) => names.get(userId) ?? 'Former member',
    }
  }, [rows])
}
