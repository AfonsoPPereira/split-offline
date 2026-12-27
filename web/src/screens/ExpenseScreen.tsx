import { useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router'
import { BackLink } from '../components/BackLink'
import { NotFound } from '../components/NotFound'
import { addExpense, deleteExpense, updateExpense } from '../db/actions'
import type { Expense, SplitMode } from '../db/db'
import { useGroup, type GroupData } from '../db/useGroup'
import { today } from '../domain/dates'
import { amountToInput, formatMoney, parseAmount, splitEqually, sumShares, type Shares } from '../domain/money'

export function ExpenseScreen() {
  const { groupId = '', expenseId } = useParams()
  const data = useGroup(groupId)
  if (data === undefined) return null
  if (data === null) return <NotFound what="group" />

  const expense = data.expenses.find(({ id }) => id === expenseId)
  if (expenseId && !expense) return <NotFound what="expense" />
  return <ExpenseForm key={expenseId} data={data} expense={expense} />
}

function ExpenseForm({ data, expense }: { data: GroupData; expense?: Expense }) {
  const { group } = data
  // Someone who left can still be part of an older expense.
  const members = data.members.concat(
    data.allMembers.filter(
      ({ userId, active }) => !active && expense && (userId in expense.shares || userId === expense.payerId),
    ),
  )
  const navigate = useNavigate()
  const groupPath = `/groups/${group.id}`

  const [amountText, setAmountText] = useState(expense ? amountToInput(expense.amountCents) : '')
  const [splitMode, setSplitMode] = useState<SplitMode>(expense?.splitMode ?? 'equal')
  const [included, setIncluded] = useState(
    () => new Set(expense ? Object.keys(expense.shares) : members.map(({ userId }) => userId)),
  )
  const [exactText, setExactText] = useState<Record<string, string>>(() =>
    Object.fromEntries(Object.entries(expense?.shares ?? {}).map(([id, cents]) => [id, amountToInput(cents)])),
  )
  const [error, setError] = useState('')

  const amountCents = parseAmount(amountText)
  const shares = splitMode === 'equal' ? equalShares() : exactShares()

  function equalShares(): Shares | null {
    return amountCents && included.size > 0 ? splitEqually(amountCents, [...included]) : null
  }

  function exactShares(): Shares | null {
    const result: Shares = {}
    for (const { userId } of members) {
      const text = exactText[userId]?.trim()
      if (!text) continue
      const cents = parseAmount(text)
      if (cents === null) return null
      if (cents > 0) result[userId] = cents
    }
    return result
  }

  function toggle(userId: string) {
    const next = new Set(included)
    if (!next.delete(userId)) next.add(userId)
    setIncluded(next)
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!amountCents) return setError('Enter a valid amount, such as 12.50.')
    if (!shares) return setError(splitMode === 'equal' ? 'Choose at least one person.' : 'Check the amounts.')
    const difference = amountCents - sumShares(shares)
    if (difference !== 0) {
      const missing = formatMoney(Math.abs(difference), group.currency)
      return setError(difference > 0 ? `${missing} left to assign.` : `${missing} too much assigned.`)
    }

    const form = new FormData(event.currentTarget)
    const input = {
      payerId: String(form.get('payer')),
      description: String(form.get('description')),
      spentOn: String(form.get('spentOn')),
      amountCents,
      splitMode,
      shares,
    }
    await (expense ? updateExpense(expense.id, input) : addExpense(group.id, input))
    navigate(groupPath)
  }

  async function remove() {
    if (!expense || !window.confirm(`Delete "${expense.description}"?`)) return
    await deleteExpense(expense.id)
    navigate(groupPath)
  }

  return (
    <main>
      <BackLink to={groupPath}>{group.name}</BackLink>
      <h1>{expense ? 'Edit expense' : 'Add expense'}</h1>
      <form className="card" onSubmit={submit}>
        <label>
          Description
          <input name="description" required maxLength={120} pattern=".*\S.*" defaultValue={expense?.description} />
        </label>
        <label>
          Amount ({group.currency})
          <input inputMode="decimal" required value={amountText} onChange={(e) => setAmountText(e.target.value)} />
        </label>
        <label>
          Paid by
          <select name="payer" defaultValue={expense?.payerId}>
            {members.map(({ userId, name }) => (
              <option key={userId} value={userId}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Date
          <input name="spentOn" type="date" required defaultValue={expense?.spentOn ?? today()} />
        </label>

        <fieldset>
          <legend>Split</legend>
          <div className="choices">
            {(['equal', 'exact'] as const).map((mode) => (
              <label key={mode} className="inline">
                <input
                  type="radio"
                  name="splitMode"
                  checked={splitMode === mode}
                  onChange={() => setSplitMode(mode)}
                />
                {mode === 'equal' ? 'Equally' : 'Exact amounts'}
              </label>
            ))}
          </div>
          {members.map(({ userId, name }) =>
            splitMode === 'equal' ? (
              <label key={userId} className="row">
                <span className="inline">
                  <input type="checkbox" checked={included.has(userId)} onChange={() => toggle(userId)} />
                  {name}
                </span>
                <span className="muted">{formatMoney(shares?.[userId] ?? 0, group.currency)}</span>
              </label>
            ) : (
              <label key={userId} className="row">
                <span>{name}</span>
                <input
                  className="amount"
                  inputMode="decimal"
                  placeholder="0.00"
                  aria-label={`Share of ${name}`}
                  value={exactText[userId] ?? ''}
                  onChange={(e) => setExactText({ ...exactText, [userId]: e.target.value })}
                />
              </label>
            ),
          )}
        </fieldset>

        {error && <p role="alert">{error}</p>}
        <button type="submit">Save</button>
        {expense && (
          <button type="button" className="danger" onClick={remove}>
            Delete expense
          </button>
        )}
      </form>
    </main>
  )
}
