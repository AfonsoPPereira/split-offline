import { useEffect, useState, type FormEvent } from 'react'
import { countEvent } from '../analytics'
import { api, errorMessage, type Account, type Demo } from '../api/client'
import { startSession } from '../session'

/** With `email`, asks the current user to sign in again, for example when the session expired. */
export function AuthForm({ email: knownEmail, onDone }: { email?: string; onDone?: () => void }) {
  const [isNew, setIsNew] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [demo, setDemo] = useState<Demo>()

  useEffect(() => {
    // Without an answer, the form still works.
    api.demo().then(setDemo, () => {})
  }, [])

  async function enter(account: () => Promise<Account>) {
    setBusy(true)
    setError('')
    try {
      await startSession(await account())
      onDone?.()
    } catch (cause) {
      setError(errorMessage(cause))
      setBusy(false)
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const email = String(form.get('email'))
    const password = String(form.get('password'))
    void enter(() =>
      isNew ? api.signUp({ email, password, name: String(form.get('name')) }) : api.signIn({ email, password }),
    )
  }

  const demoPeople = demo?.people.filter(({ email }) => !knownEmail || email === knownEmail) ?? []

  return (
    <form className="card" onSubmit={submit}>
      {demo && demoPeople.length > 0 && (
        <section className="card" aria-labelledby="demo-title">
          <h2 id="demo-title">Try the demo</h2>
          <p>
            Invented people who share a trip. Open a second browser as someone else to see changes arrive, or go offline
            and edit the same expense in both. Anyone can change this data, and it starts over every day.
          </p>
          {demoPeople.map(({ name, email }) => (
            <button
              key={email}
              type="button"
              disabled={busy}
              onClick={() => {
                countEvent(`demo-${name.toLowerCase()}`)
                void enter(() => api.signIn({ email, password: demo.password }))
              }}
            >
              Enter as {name}
            </button>
          ))}
        </section>
      )}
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
