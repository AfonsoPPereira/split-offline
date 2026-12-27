import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, expect, test, vi } from 'vitest'
import App from './App'
import { db } from './db/db'
import { addMembers, signInAs } from './test/data'

const user = userEvent.setup()

// The network is off in every test here: the app must not need it.
beforeEach(() => {
  vi.stubGlobal('fetch', () => {
    throw new Error('The network was used')
  })
})

async function openNewGroup() {
  await signInAs('Ana')
  render(
    <MemoryRouter>
      <App />
    </MemoryRouter>,
  )
  await user.type(await screen.findByLabelText('Name'), 'Trip')
  await user.click(screen.getByRole('button', { name: 'Create group' }))
  await screen.findByRole('heading', { name: 'Trip' })
  await addMembers((await db.groups.toCollection().first())!.id, 'Rui', 'Marta')
  await screen.findByText('Marta')
}

async function addExpense(description: string, amount: string) {
  await user.click(screen.getByRole('link', { name: 'Add expense' }))
  await user.type(await screen.findByLabelText('Description'), description)
  await user.type(screen.getByLabelText(/^Amount/), amount)
}

const balances = () => screen.findByRole('region', { name: 'Balances' })

test('add, edit and delete an expense', async () => {
  await openNewGroup()
  await addExpense('Dinner', '30')
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(await within(await balances()).findByText(/gets .*20\.00/)).toBeInTheDocument()

  await user.click(await screen.findByRole('link', { name: /Dinner/ }))
  const amount = await screen.findByLabelText(/^Amount/)
  await user.clear(amount)
  await user.type(amount, '60')
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(await within(await balances()).findByText(/gets .*40\.00/)).toBeInTheDocument()

  vi.spyOn(window, 'confirm').mockReturnValue(true)
  await user.click(await screen.findByRole('link', { name: /Dinner/ }))
  await user.click(await screen.findByRole('button', { name: 'Delete expense' }))
  expect(await screen.findByText('No expenses yet.')).toBeInTheDocument()
})

test('exact amounts must add up to the total', async () => {
  await openNewGroup()
  await addExpense('Tickets', '10')
  await user.click(screen.getByLabelText('Exact amounts'))
  await user.type(screen.getByLabelText('Share of Ana'), '4')
  await user.type(screen.getByLabelText('Share of Rui'), '5')
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(screen.getByRole('alert')).toHaveTextContent(/1\.00 left to assign/)

  await user.type(screen.getByLabelText('Share of Marta'), '1')
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(await screen.findByRole('link', { name: /Tickets/ })).toBeInTheDocument()
})

test('settle up, then undo', async () => {
  await openNewGroup()
  await addExpense('Dinner', '30')
  await user.click(screen.getByRole('button', { name: 'Save' }))
  await user.click(await screen.findByRole('link', { name: 'Settle up' }))
  await user.click((await screen.findAllByRole('button', { name: 'Mark as paid' }))[0])
  await user.click(await screen.findByRole('button', { name: 'Mark as paid' }))
  expect(await screen.findByText('Everyone is settled.')).toBeInTheDocument()

  await user.click(screen.getAllByRole('button', { name: 'Undo' })[0])
  expect(await screen.findByRole('button', { name: 'Mark as paid' })).toBeInTheDocument()
})
