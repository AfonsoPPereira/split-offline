import { randomUUID } from 'node:crypto'
import { expect, test as base, type Browser, type Page } from '@playwright/test'

/** Two people in one group, each on their own device. */
const test = base.extend<{ ana: Page; rui: Page }>({
  ana: async ({ browser }, use) => {
    const page = await signUp(browser, 'Ana')
    await page.getByLabel('Name', { exact: true }).fill('Trip')
    await page.getByRole('button', { name: 'Create group' }).click()
    await expect(page.getByRole('heading', { name: 'Trip' })).toBeVisible()
    await use(page)
    await page.context().close()
  },
  rui: async ({ browser, ana }, use) => {
    await ana.getByRole('button', { name: 'Invite people' }).click()
    const link = await ana.getByLabel(/Invite link/).inputValue()
    const page = await signUp(browser, 'Rui', link)
    await page.getByRole('button', { name: 'Join group' }).click()
    await expect(page.getByRole('heading', { name: 'Trip' })).toBeVisible()
    await expect(balances(ana)).toContainText('Rui')
    await use(page)
    await page.context().close()
  },
})

// Requests that pass through a service worker cannot be intercepted with `route`.
test.use({ serviceWorkers: 'block' })

async function signUp(browser: Browser, name: string, url = '/'): Promise<Page> {
  const page = await (await browser.newContext()).newPage()
  await page.goto(url)
  await page.getByRole('button', { name: 'I am new here' }).click()
  await page.getByLabel('Your name').fill(name)
  await page.getByLabel('Email').fill(`${randomUUID()}@example.com`)
  await page.getByLabel('Password').fill('correct horse battery')
  await page.getByRole('button', { name: 'Create account' }).click()
  return page
}

async function addExpense(page: Page, description: string, amount: string, payer: string) {
  await page.getByRole('link', { name: 'Add expense' }).click()
  await page.getByLabel('Description').fill(description)
  await page.getByLabel(/^Amount/).fill(amount)
  await page.getByLabel('Paid by').selectOption(payer)
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(expense(page, description)).toBeVisible()
}

async function changeAmount(page: Page, description: string, amount: string) {
  await expense(page, description).click()
  await page.getByLabel(/^Amount/).fill(amount)
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(expense(page, description)).toContainText(amount)
}

const expense = (page: Page, description: string) => page.getByRole('link', { name: new RegExp(description) })
const balances = (page: Page) => page.getByRole('region', { name: 'Balances' })
const setOffline = (offline: boolean, ...pages: Page[]) =>
  Promise.all(pages.map((page) => page.context().setOffline(offline)))
const synced = (page: Page) => expect(page.getByRole('status')).toHaveText('Synced.')

test('a change shows up on the other device within about a second', async ({ ana, rui }) => {
  await addExpense(ana, 'Dinner', '30.00', 'Ana')
  await expect(expense(rui, 'Dinner')).toBeVisible({ timeout: 1_500 })
})

test('expenses added offline on both devices converge', async ({ ana, rui }) => {
  await setOffline(true, ana, rui)
  await addExpense(ana, 'Dinner', '30.00', 'Ana')
  await addExpense(rui, 'Taxi', '10.00', 'Rui')
  await expect(ana.getByRole('status')).toContainText('1 change waiting to sync')
  await expect(expense(ana, 'Taxi')).toHaveCount(0)

  await setOffline(false, ana, rui)
  for (const page of [ana, rui]) {
    await synced(page)
    await expect(expense(page, 'Dinner')).toBeVisible()
    await expect(expense(page, 'Taxi')).toBeVisible()
    await expect(balances(page)).toContainText('Anagets €10.00')
    await expect(balances(page)).toContainText('Ruiowes €10.00')
  }
})

test('two offline edits to one amount: the second person decides, and both converge', async ({ ana, rui }) => {
  await addExpense(ana, 'Dinner', '30.00', 'Ana')
  await expect(expense(rui, 'Dinner')).toBeVisible()

  await setOffline(true, ana, rui)
  await changeAmount(ana, 'Dinner', '40.00')
  await changeAmount(rui, 'Dinner', '50.00')
  await setOffline(false, ana)
  await synced(ana)
  await setOffline(false, rui)

  await rui.getByRole('link', { name: 'Compare and choose' }).click()
  await expect(rui.getByRole('region', { name: 'In the group now' })).toContainText('€40.00')
  await expect(rui.getByRole('region', { name: 'Yours' })).toContainText('€50.00')
  await rui.getByRole('button', { name: 'Use mine' }).click()

  for (const page of [ana, rui]) {
    await expect(expense(page, 'Dinner')).toContainText('€50.00')
    await expect(balances(page)).toContainText('Anagets €25.00')
  }
})

test('an answer lost on the way back does not duplicate the expense', async ({ ana, rui }) => {
  let lost = 0
  await ana.route('**/sync', async (route) => {
    if (lost > 0) return route.continue()
    lost += 1
    await route.fetch() // The server applies the change...
    await route.abort() // ...but the device never hears about it.
  })
  await addExpense(ana, 'Dinner', '30.00', 'Ana')
  await expect(expense(rui, 'Dinner')).toBeVisible()

  await ana.evaluate(() => window.dispatchEvent(new Event('focus')))
  await synced(ana)
  expect(lost).toBe(1)
  for (const page of [ana, rui]) {
    await expect(expense(page, 'Dinner')).toHaveCount(1)
    await expect(balances(page)).toContainText('Anagets €15.00')
  }
})
