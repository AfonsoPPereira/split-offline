import { useLiveQuery } from 'dexie-react-hooks'
import { useState, type FormEvent } from 'react'
import { errorMessage } from '../api/client'
import { BackLink } from '../components/BackLink'
import { AuthForm } from '../components/AuthForm'
import { db } from '../db/db'
import { deleteAccount, signOut } from '../session'
import { sync, useSyncState } from '../sync/engine'

export function AccountScreen() {
  const profile = useLiveQuery(() => db.profile.toCollection().first())
  const pending = useLiveQuery(() => db.outbox.count()) ?? 0
  const state = useSyncState()
  const [error, setError] = useState('')

  async function attempt(action: () => Promise<void>) {
    setError('')
    try {
      await action()
    } catch (cause) {
      setError(errorMessage(cause))
    }
  }

  async function leaveDevice() {
    const warning = `${pending} changes are not synced yet and will be lost. Sign out anyway?`
    if (pending === 0 || window.confirm(warning)) await signOut()
  }

  function submitDeletion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const password = String(new FormData(event.currentTarget).get('password'))
    if (window.confirm('Delete your account for good?')) void attempt(() => deleteAccount(password))
  }

  return (
    <main>
      <BackLink to="/">Groups</BackLink>
      <h1>Account</h1>
      <p>
        {profile?.name} <small className="muted">{profile?.email}</small>
      </p>
      {state === 'signed-out' && <AuthForm email={profile?.email} onDone={() => void sync()} />}
      {error && <p role="alert">{error}</p>}
      <section>
        <button type="button" className="secondary" onClick={() => attempt(leaveDevice)}>
          Sign out
        </button>
        <p className="muted">Signing out removes the groups from this device. They stay on the server.</p>
      </section>
      <form className="card" onSubmit={submitDeletion}>
        <h2>Delete account</h2>
        <p>
          Your name and email are removed. Expenses stay in the groups under "Deleted user", because the balances of
          the other members depend on them.
        </p>
        <label>
          Password
          <input name="password" type="password" required autoComplete="current-password" />
        </label>
        <button type="submit" className="danger">
          Delete account
        </button>
      </form>
    </main>
  )
}
