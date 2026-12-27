import { useState, type FormEvent } from 'react'
import { api, errorMessage } from '../api/client'
import { startSession } from '../session'

export function AuthScreen() {
  const [isNew, setIsNew] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const email = String(form.get('email'))
    const password = String(form.get('password'))
    setBusy(true)
    setError('')
    try {
      await startSession(
        await (isNew
          ? api.signUp({ email, password, name: String(form.get('name')) })
          : api.signIn({ email, password })),
      )
    } catch (cause) {
      setError(errorMessage(cause))
      setBusy(false)
    }
  }

  return (
    <main>
      <h1>Split Offline</h1>
      <p>Shared expenses that keep working without a connection. You only need one to sign in.</p>
      <form className="card" onSubmit={submit}>
        <h2>{isNew ? 'Create account' : 'Sign in'}</h2>
        {isNew && (
          <label>
            Your name
            <input name="name" required maxLength={60} autoComplete="name" />
          </label>
        )}
        <label>
          Email
          <input name="email" type="email" required autoComplete="email" />
        </label>
        <label>
          Password
          <input
            name="password"
            type="password"
            required
            minLength={isNew ? 10 : undefined}
            autoComplete={isNew ? 'new-password' : 'current-password'}
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <button type="submit" disabled={busy}>
          {isNew ? 'Create account' : 'Sign in'}
        </button>
        <button type="button" className="secondary" onClick={() => setIsNew(!isNew)}>
          {isNew ? 'I already have an account' : 'I am new here'}
        </button>
      </form>
    </main>
  )
}
