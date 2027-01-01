import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, test, vi } from 'vitest'
import { api } from '../api/client'
import { db } from '../db/db'
import { AuthForm } from './AuthForm'

const alice = { name: 'Alice', email: 'alice@demo.example' }

beforeEach(() => void vi.restoreAllMocks())

test('enters the public demo with one click', async () => {
  vi.spyOn(api, 'demo').mockResolvedValue({ password: 'secret', people: [alice] })
  const signIn = vi.spyOn(api, 'signIn').mockResolvedValue({ id: '1', ...alice })
  const onDone = vi.fn()
  render(<AuthForm onDone={onDone} />)

  await userEvent.click(await screen.findByRole('button', { name: 'Enter as Alice' }))
  expect(signIn).toHaveBeenCalledWith({ email: alice.email, password: 'secret' })
  await vi.waitFor(() => expect(onDone).toHaveBeenCalled())
  expect((await db.profile.toCollection().first())?.email).toBe(alice.email)
})

test('offers no demo on other installations', async () => {
  const demo = vi.spyOn(api, 'demo').mockResolvedValue(undefined)
  render(<AuthForm />)
  await vi.waitFor(() => expect(demo).toHaveBeenCalled())
  expect(screen.queryByText('Try the demo')).not.toBeInTheDocument()
})
