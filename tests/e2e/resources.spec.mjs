import { test, expect } from '@playwright/test'
import { openPortal } from './api.mjs'
import { NOW, PROFILES, userRoutes } from './fixtures.mjs'

test('lists the monitoring profiles', async ({ page }) => {
  const api = await openPortal(page, 'resources/monitoring', {clock: NOW, user: {}, routes: userRoutes()})
  for (const profile of PROFILES) {
    await expect(page.getByRole('link', {name: profile.profilename})).toBeVisible()
  }
  await expect(page).toHaveScreenshot('monitoring-profiles.png', {fullPage: true})
  expect(api.unmocked).toEqual([])
})

test('lists the firmwares and the presets', async ({ page }) => {
  const api = await openPortal(page, 'resources/firmware', {clock: NOW, user: {}, routes: userRoutes()})
  await expect(page.getByRole('link', {name: 'tutorial_m3'})).toBeVisible()
  await expect(page.getByRole('link', {name: 'lorawan_class_a'})).toBeVisible()
  await expect(page.getByRole('link', {name: 'iotlab-m3-default'})).toHaveCount(0)
  await expect(page).toHaveScreenshot('firmwares.png', {fullPage: true})
  await page.getByRole('tab', {name: 'Presets'}).click()
  await expect(page.getByRole('link', {name: 'iotlab-m3-default'})).toBeVisible()
  expect(api.unmocked).toEqual([])
})
