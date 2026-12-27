import { useLiveQuery } from 'dexie-react-hooks'
import { Navigate, useNavigate, useParams } from 'react-router'
import { BackLink } from '../components/BackLink'
import { NotFound } from '../components/NotFound'
import type { ExpenseInput } from '../db/actions'
import { chooseMine, keepTheirs, restoreAsNew, toInput, withMine } from '../db/conflicts'
import { db } from '../db/db'
import { useGroup, type GroupData } from '../db/useGroup'
import { formatDate } from '../domain/dates'
import { formatMoney, sameMoney } from '../domain/money'

export function ConflictScreen() {
  const { groupId = '', recordId = '' } = useParams()
  const navigate = useNavigate()
  const data = useGroup(groupId)
  // Read live: the choice must be about the current version, even if it changes again meanwhile.
  const rows = useLiveQuery(
    () => Promise.all([db.conflicts.get(recordId), db.expenses.get(recordId)]),
    [recordId],
  )
  if (data === undefined || rows === undefined) return null
  if (data === null) return <NotFound what="group" />

  const [conflict, current] = rows
  const groupPath = `/groups/${groupId}`
  if (!conflict) return <Navigate to={groupPath} replace />

  const deleted = !current || current.deletedAt !== null
  const mine = deleted ? conflict.mine : withMine(current, conflict)

  async function choose(action: () => Promise<void>) {
    await action()
    navigate(groupPath)
  }

  return (
    <main>
      <BackLink to={groupPath}>{data.group.name}</BackLink>
      <h1>Which version is right?</h1>
      <p>
        {deleted
          ? 'Someone deleted this expense while you were editing it.'
          : 'You and someone else changed this expense at the same time.'}
      </p>
      <div className="versions">
        <section className="card" aria-labelledby="theirs">
          <h2 id="theirs">In the group now</h2>
          {deleted ? <p>Deleted</p> : <Version data={data} version={toInput(current)} other={mine} />}
          <button type="button" className="secondary" onClick={() => choose(() => keepTheirs(conflict))}>
            {deleted ? 'Keep it deleted' : 'Keep this one'}
          </button>
        </section>
        <section className="card" aria-labelledby="mine">
          <h2 id="mine">Yours</h2>
          <Version data={data} version={mine} other={deleted ? mine : toInput(current)} />
          <button
            type="button"
            onClick={() => choose(() => (deleted ? restoreAsNew(conflict) : chooseMine(conflict)))}
          >
            {deleted ? 'Add it as a new expense' : 'Use mine'}
          </button>
        </section>
      </div>
    </main>
  )
}

function Version({ data, version, other }: { data: GroupData; version: ExpenseInput; other: ExpenseInput }) {
  const { group, nameOf } = data
  const moneyDiffers = !sameMoney(version, other)
  return (
    <dl>
      <Field label="Description" value={version.description} differs={version.description !== other.description} />
      <Field label="Amount" value={formatMoney(version.amountCents, group.currency)} differs={moneyDiffers} />
      <Field
        label="Split"
        value={Object.entries(version.shares)
          .map(([id, cents]) => `${nameOf(id)} ${formatMoney(cents, group.currency)}`)
          .sort()
          .join(', ')}
        differs={moneyDiffers}
      />
      <Field label="Paid by" value={nameOf(version.payerId)} differs={version.payerId !== other.payerId} />
      <Field label="Date" value={formatDate(version.spentOn)} differs={version.spentOn !== other.spentOn} />
    </dl>
  )
}

function Field({ label, value, differs }: { label: string; value: string; differs: boolean }) {
  return (
    <div>
      <dt className="muted">{label}</dt>
      <dd>{differs ? <mark>{value}</mark> : value}</dd>
    </div>
  )
}
