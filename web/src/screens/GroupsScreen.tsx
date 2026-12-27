import { useLiveQuery } from 'dexie-react-hooks'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { createGroup } from '../db/actions'
import { db } from '../db/db'

const CURRENCIES = ['EUR', 'USD', 'GBP', 'CHF', 'BRL']

export function GroupsScreen() {
  const groups = useLiveQuery(() => db.groups.toCollection().sortBy('name'))
  const navigate = useNavigate()

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const id = await createGroup(String(form.get('name')).trim(), String(form.get('currency')))
    navigate(`/groups/${id}`)
  }

  return (
    <main>
      <Link className="back" to="/account">
        Account
      </Link>
      <h1>Your groups</h1>
      {groups?.length === 0 && <p className="muted">No groups yet. Create the first one below.</p>}
      <ul className="list">
        {groups?.map((group) => (
          <li key={group.id}>
            <Link className="row" to={`/groups/${group.id}`}>
              <span>{group.name}</span>
              <span className="muted">{group.currency}</span>
            </Link>
          </li>
        ))}
      </ul>

      <form className="card" onSubmit={submit}>
        <h2>New group</h2>
        <label>
          Name
          <input name="name" required maxLength={80} pattern=".*\S.*" />
        </label>
        <label>
          Currency
          <select name="currency">
            {CURRENCIES.map((code) => (
              <option key={code}>{code}</option>
            ))}
          </select>
        </label>
        <button type="submit">Create group</button>
      </form>
    </main>
  )
}
