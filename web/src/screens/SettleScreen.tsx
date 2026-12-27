import { useParams } from 'react-router'
import { BackLink } from '../components/BackLink'
import { NotFound } from '../components/NotFound'
import { addSettlement, deleteSettlement } from '../db/actions'
import { useGroup } from '../db/useGroup'
import { formatDate, today } from '../domain/dates'
import { formatMoney, suggestSettlements } from '../domain/money'

export function SettleScreen() {
  const { groupId = '' } = useParams()
  const data = useGroup(groupId)
  if (data === undefined) return null
  if (data === null) return <NotFound what="group" />

  const { group, balances, settlements, nameOf } = data
  const suggestions = suggestSettlements(balances)
  const money = (cents: number) => formatMoney(cents, group.currency)

  return (
    <main>
      <BackLink to={`/groups/${groupId}`}>{group.name}</BackLink>
      <h1>Settle up</h1>

      <section aria-labelledby="suggested">
        <h2 id="suggested">Suggested payments</h2>
        {suggestions.length === 0 && <p className="muted">Everyone is settled.</p>}
        <ul className="list">
          {suggestions.map((payment) => (
            <li key={`${payment.fromId}-${payment.toId}`} className="row">
              <span>
                {nameOf(payment.fromId)} pays {nameOf(payment.toId)} {money(payment.amountCents)}
              </span>
              <button type="button" onClick={() => addSettlement(groupId, { ...payment, settledOn: today() })}>
                Mark as paid
              </button>
            </li>
          ))}
        </ul>
      </section>

      {settlements.length > 0 && (
        <section aria-labelledby="payments">
          <h2 id="payments">Payments made</h2>
          <ul className="list">
            {settlements.map((payment) => (
              <li key={payment.id} className="row">
                <span>
                  {nameOf(payment.fromId)} paid {nameOf(payment.toId)} {money(payment.amountCents)}
                  <small className="muted">{formatDate(payment.settledOn)}</small>
                </span>
                <button type="button" className="secondary" onClick={() => deleteSettlement(payment.id)}>
                  Undo
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  )
}
