import { useState, type FormEvent } from 'react'
import { api, errorMessage } from '../api/client'
import { startSession } from '../session'

/** With `email`, asks the current user to sign in again, for example when the session expired. */
export function AuthForm({ email: knownEmail, onDone }: { email?: string; onDone?: () => void }) {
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
      onDone?.()
    } catch (cause) {
      setError(errorMessage(cause))
      setBusy(false)
    }
  }

  return (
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
        <input name="email" type="email" required defaultValue={knownEmail} readOnly={!!knownEmail} autoComplete="email" />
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
      {!knownEmail && (
        <button type="button" className="secondary" onClick={() => setIsNew(!isNew)}>
          {isNew ? 'I already have an account' : 'I am new here'}
        </button>
      )}
    </form>
  )
}
