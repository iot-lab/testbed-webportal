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

test('comes back to the page asked after the login, with its query', async ({ page }) => {
  await openPortal(page, 'experiment?nodes=grenoble,m3,1-2', {clock: NOW, routes: userRoutes()})
  await expect(page).toHaveURL(/\/testbed\/login\?next=/)
  await page.getByPlaceholder('Username').fill('alice')
  await page.getByPlaceholder('Password').fill('secret')
  await page.getByRole('button', {name: 'Log in'}).click()
  await expect(page).toHaveURL(/\/testbed\/experiment\?nodes=grenoble,m3,1-2$/)
  await expect(page.getByText('2 nodes selected')).toBeVisible()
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

test('follows the light or dark mode of the system, also when it changes', async ({ page }) => {
  await page.emulateMedia({colorScheme: 'light'})
  await openPortal(page, 'login')
  const html = page.locator('html')
  const logo = page.locator('.navbar-brand img')
  await expect(html).toHaveAttribute('data-bs-theme', 'light')
  await expect.poll(() => logo.evaluate(img => img.currentSrc)).toMatch(/logo-iotlab-[^/]*\.png$/)
  expect(await logo.evaluate(img => img.currentSrc)).not.toMatch(/logo-iotlab-dark/)

  await page.emulateMedia({colorScheme: 'dark'})
  await expect(html).toHaveAttribute('data-bs-theme', 'dark')
  await expect.poll(() => logo.evaluate(img => img.currentSrc)).toMatch(/logo-iotlab-dark/)
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(33, 37, 41)')
})
