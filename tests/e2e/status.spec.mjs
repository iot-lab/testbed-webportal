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

test('exports the nodes as CSV', async ({ page }) => {
  await openPortal(page, 'status', {clock: NOW, user: {}, routes: userRoutes()})
  await page.getByRole('button', {name: 'Download'}).click()
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', {name: /properties CSV/}).click(),
  ])
  expect(download.suggestedFilename()).toEqual('iotlab-nodes.csv')
  const lines = (await (await download.createReadStream()).toArray()).join('').split('\n')
  const fields = Object.keys(NODES[0]).sort()
  expect(lines[0]).toEqual(fields.map(field => `"${field}"`).join(','))
  expect(lines).toHaveLength(NODES.length + 1)
  expect(lines[1]).toContain('"m3-1.grenoble.iot-lab.info"')
})
