import { test, expect } from '@playwright/test'
import { openPortal } from './api.mjs'
import { NODES, NOW, userRoutes } from './fixtures.mjs'

test('lists the nodes of the testbed', async ({ page }) => {
  const api = await openPortal(page, 'status', {clock: NOW, user: {}, routes: userRoutes()})
  await expect(page.getByText(`${NODES.length} nodes`).first()).toBeVisible()
  await expect(page.getByRole('cell', {name: 'st-lrwan1-2.saclay.iot-lab.info'})).toBeVisible()
  await expect(page).toHaveScreenshot('status.png', {fullPage: true})
  expect(api.unmocked).toEqual([])
})

test('loads the activity of a site', async ({ page }) => {
  const api = await openPortal(page, 'drawgantt', {clock: NOW, routes: userRoutes()})
  await page.getByRole('link', {name: 'saclay'}).click()
  await expect.poll(() => api.requests.filter(call => call.path.startsWith('/drawgantt/')).map(call => call.path).sort())
    .toEqual(['/drawgantt/experiments', '/drawgantt/nodes'])
  await expect(page).toHaveScreenshot('drawgantt-saclay.png', {fullPage: true})
  expect(api.unmocked).toEqual([])
})
