import { test, expect } from '@playwright/test'
import { openPortal } from './api.mjs'
import { NOW, USER, userRoutes } from './fixtures.mjs'

test('logs in and lands on the dashboard', async ({ page }) => {
  const api = await openPortal(page, '', {clock: NOW, routes: userRoutes()})
  await expect(page).toHaveURL(/\/testbed\/login/)
  await page.getByPlaceholder('Username').fill('alice')
  await page.getByPlaceholder('Password').fill('secret')
  await page.getByRole('button', {name: 'Log in'}).click()
  await expect(page).toHaveURL(/\/testbed\/dashboard/)
  const login = api.requests.find(call => call.path === '/user')
  expect(login.request.headers().authorization).toEqual('Basic ' + Buffer.from('alice:secret').toString('base64'))
  expect(await page.evaluate(() => localStorage.getItem('username'))).toEqual(USER.login)
})

test('refuses wrong credentials', async ({ page }) => {
  await openPortal(page, 'login', {routes: {'GET /user': {status: 401, body: {message: 'Unauthorized'}}}})
  await page.getByPlaceholder('Username').fill('alice')
  await page.getByPlaceholder('Password').fill('wrong')
  await page.getByRole('button', {name: 'Log in'}).click()
  await expect(page.getByPlaceholder('Password')).toHaveClass(/is-invalid/)
  await expect(page).toHaveURL(/\/testbed\/login/)
})

for (const name of ['login', 'signup', 'reset']) {
  test(`shows the ${name} page`, async ({ page }) => {
    await openPortal(page, name, {clock: NOW})
    await expect(page.locator('form').first()).toBeVisible()
    await expect(page).toHaveScreenshot(`${name}.png`, {fullPage: true})
  })
}
