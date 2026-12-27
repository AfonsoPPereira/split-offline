import { Link, useParams } from 'react-router'
import { BackLink } from '../components/BackLink'
import { Conflicts } from '../components/Conflicts'
import { InviteButton } from '../components/InviteButton'
import { Issues } from '../components/Issues'
import { NotFound } from '../components/NotFound'
import { SyncStatus } from '../components/SyncStatus'
import { useGroup } from '../db/useGroup'
import { formatDate } from '../domain/dates'
import { formatMoney } from '../domain/money'

export function GroupScreen() {
  const { groupId = '' } = useParams()
  const data = useGroup(groupId)
  if (data === undefined) return null
  if (data === null) return <NotFound what="group" />

  const { group, people, expenses, balances, nameOf } = data
  const money = (cents: number) => formatMoney(cents, group.currency)

  return (
    <main>
      <BackLink to="/">Groups</BackLink>
      <h1>{group.name}</h1>
      <SyncStatus groupId={groupId} />
      <Conflicts groupId={groupId} />
      <Issues groupId={groupId} />

      <section aria-labelledby="balances">
        <h2 id="balances">Balances</h2>
        <ul className="list">
          {people.map(({ userId, name }) => {
            const cents = balances.get(userId) ?? 0
            return (
              <li key={userId} className="row">
                <span>{name}</span>
                <span className={cents > 0 ? 'positive' : cents < 0 ? 'negative' : 'muted'}>
                  {cents === 0 ? 'settled' : cents > 0 ? `gets ${money(cents)}` : `owes ${money(-cents)}`}
                </span>
              </li>
            )
          })}
        </ul>
        <Link className="button secondary" to={`/groups/${groupId}/settle`}>
          Settle up
        </Link>
      </section>

      <section>
        <InviteButton groupId={groupId} />
      </section>

      <section aria-labelledby="expenses">
        <h2 id="expenses">Expenses</h2>
        {expenses.length === 0 && <p className="muted">No expenses yet.</p>}
        <ul className="list">
          {expenses.map((expense) => (
            <li key={expense.id}>
              <Link className="row" to={`/groups/${groupId}/expenses/${expense.id}`}>
                <span>
                  {expense.description}
                  <small className="muted">
                    {formatDate(expense.spentOn)} · paid by {nameOf(expense.payerId)}
                  </small>
                </span>
                <span>{money(expense.amountCents)}</span>
              </Link>
            </li>
          ))}
        </ul>
        <Link className="button" to={`/groups/${groupId}/expenses/new`}>
          Add expense
        </Link>
      </section>
    </main>
  )
}
