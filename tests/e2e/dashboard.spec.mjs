import { test, expect } from '@playwright/test'
import { openPortal } from './api.mjs'
import { NOW, userRoutes } from './fixtures.mjs'

test('shows the experiments of the user', async ({ page }) => {
  const api = await openPortal(page, 'dashboard', {clock: NOW, user: {}, routes: userRoutes()})
  await expect(page.getByText('riot-lora')).toBeVisible()
  await expect(page.getByText('night-measures')).toBeVisible()
  await expect(page.locator('.text-bg-success').first()).toHaveText('1')
  await expect(page).toHaveScreenshot('dashboard.png', {fullPage: true})
  expect(api.unmocked).toEqual([])
})

test('shows the tooltip of a button of the header', async ({ page }) => {
  await openPortal(page, 'dashboard', {clock: NOW, user: {}, routes: userRoutes()})
  await page.locator('header a[href="/testbed/dashboard"]').hover()
  await expect(page.getByRole('tooltip')).toHaveText('My experiments')
})

test('draws the icons of the toolbar of the header 15% smaller than its text', async ({ page }) => {
  await openPortal(page, 'dashboard', {clock: NOW, user: {}, routes: userRoutes()})
  const ratios = await page.locator('header [role="toolbar"] .btn i').evaluateAll(icons =>
    icons.map(icon => parseFloat(getComputedStyle(icon).fontSize) / parseFloat(getComputedStyle(icon.parentElement).fontSize)))
  expect(ratios).toHaveLength(6)
  for (const ratio of ratios) {
    expect(ratio).toBeCloseTo(0.85)
  }
})

test('logs out', async ({ page }) => {
  await openPortal(page, 'dashboard', {clock: NOW, user: {}, routes: userRoutes()})
  await page.getByRole('button', {name: 'Logout'}).click()
  await expect(page).toHaveURL(/\/testbed\/login/)
  expect(await page.evaluate(() => localStorage.getItem('apiAuth'))).toBe(null)
})
