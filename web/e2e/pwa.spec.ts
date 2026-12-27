import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'

test('opens and works without a connection after the first visit', async ({ page, context }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'I am new here' }).click()
  await page.getByLabel('Your name').fill('Ana')
  await page.getByLabel('Email').fill(`${randomUUID()}@example.com`)
  await page.getByLabel('Password').fill('correct horse battery')
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByRole('heading', { name: 'Your groups' })).toBeVisible()
  await page.evaluate(async () => void (await navigator.serviceWorker.ready))

  await context.setOffline(true)
  await page.reload()
  await page.getByLabel('Name', { exact: true }).fill('Trip')
  await page.getByRole('button', { name: 'Create group' }).click()
  await expect(page.getByRole('heading', { name: 'Trip' })).toBeVisible()

  // A deep link, opened offline.
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Trip' })).toBeVisible()
  await expect(page.getByRole('status')).toContainText('1 change waiting to sync')

  await context.setOffline(false)
  await expect(page.getByRole('status')).toHaveText('Synced.')
})
