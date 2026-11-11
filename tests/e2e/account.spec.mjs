import { test, expect } from '@playwright/test'
import { openPortal } from './api.mjs'
import { NOW, USER, userRoutes } from './fixtures.mjs'

test('shows the account of the user', async ({ page }) => {
  const api = await openPortal(page, 'account', {clock: NOW, user: {}, routes: userRoutes()})
  await expect(page.getByPlaceholder('First name')).toHaveValue(USER.firstName)
  await expect(page.getByPlaceholder('Organization')).toHaveValue(USER.organization)
  await expect.poll(() => page.locator('textarea').evaluateAll(areas => areas.map(area => area.value).join('\n'))).toContain('alice@laptop')
  await expect(page).toHaveScreenshot('account.png', {fullPage: true})
  await page.getByRole('tab', {name: 'Streaming destinations'}).click()
  await expect(page.getByRole('cell', {name: 'influx', exact: true})).toBeVisible()
  expect(api.unmocked).toEqual([])
})

test('saves the changes of the account', async ({ page }) => {
  let saved
  await openPortal(page, 'account', {clock: NOW, user: {}, routes: {
    ...userRoutes(),
    'PUT /user': ({request}) => {
      saved = request.postDataJSON()
      return {}
    },
  }})
  await page.getByPlaceholder('City').fill('Lyon')
  await page.getByRole('button', {name: /Update|Save/}).first().click()
  await expect.poll(() => saved && saved.city).toEqual('Lyon')
})
