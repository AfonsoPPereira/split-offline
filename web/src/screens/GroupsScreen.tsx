import { useLiveQuery } from 'dexie-react-hooks'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { createGroup } from '../db/actions'
import { db } from '../db/db'

const CURRENCIES = ['EUR', 'USD', 'GBP', 'CHF', 'BRL']

export function GroupsScreen() {
  const groups = useLiveQuery(() => db.groups.toCollection().sortBy('name'))
  const navigate = useNavigate()
  const [error, setError] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const names = String(form.get('members')).split(',').map((name) => name.trim()).filter(Boolean)
    if (names.length < 2) return setError('Add at least two people, separated by commas.')
    if (new Set(names).size !== names.length) return setError('Each person needs a different name.')
    const id = await createGroup(String(form.get('name')).trim(), String(form.get('currency')), names)
    navigate(`/groups/${id}`)
  }

  return (
    <main>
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
          People
          <input name="members" required placeholder="Ana, Rui, Marta" />
        </label>
        <label>
          Currency
          <select name="currency">
            {CURRENCIES.map((code) => (
              <option key={code}>{code}</option>
            ))}
          </select>
        </label>
        {error && <p role="alert">{error}</p>}
        <button type="submit">Create group</button>
      </form>
    </main>
  )
}
