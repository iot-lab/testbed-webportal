import { test, expect } from '@playwright/test'
import { openPortal } from './api.mjs'
import { ADMIN, NOW, userRoutes } from './fixtures.mjs'
import { usageSummary } from '../fixtures/usageSummary.mjs'

const admin = {username: 'root', admin: true}

// the charts drawn at once (no animation of Chart.js) for the screenshots
test.use({reducedMotion: 'reduce'})

function routes (summary = usageSummary()) {
  return {...userRoutes(ADMIN), 'GET /statistics/summary': summary}
}

test('shows the statistics of the testbed', async ({ page }) => {
  const api = await openPortal(page, 'statistics?from=2025-01&to=2026-10', {clock: NOW, user: admin, routes: routes()})
  await expect(page.getByText('Experiments up to 31 October 2026')).toBeVisible()
  for (const title of ['Users per year', 'Experiments per month', 'Usage rate per month', 'Nodes per experiment', 'Usage per hour of the day', 'Users per continent', 'Users per country']) {
    await expect(page.getByRole('heading', {name: title})).toBeVisible()
  }
  await expect(page.getByText('from 2025-01')).toBeVisible()
  await expect(page.getByText('22 months')).toBeVisible()
  // the admin button of the navbar
  await expect(page.locator('header a[href$="/statistics"]')).toHaveClass(/active/)
  await expect(page).toHaveScreenshot('statistics.png', {fullPage: true})
  expect(api.unmocked).toEqual([])
})

test('follows the board types checked', async ({ page }) => {
  await openPortal(page, 'statistics', {clock: NOW, user: admin, routes: routes()})
  await page.getByLabel('dwm1001').check()
  await page.getByLabel('all nodes').uncheck()
  const legend = page.getByRole('img', {name: 'Usage rate per month'})
  await expect(legend).toBeVisible()
  await expect(page.getByLabel('dwm1001')).toBeChecked()
})

test('downloads a chart as PNG and its data as CSV', async ({ page }) => {
  await openPortal(page, 'statistics?from=2026-09&to=2026-10', {clock: NOW, user: admin, routes: routes()})
  const card = page.locator('.card').filter({has: page.getByRole('heading', {name: 'Usage rate per month'})})

  const [png] = await Promise.all([page.waitForEvent('download'), card.getByRole('button', {name: 'PNG'}).click()])
  expect(png.suggestedFilename()).toBe('usage-rate_all-m3-a8_2026-09-to-2026-10_data-2026-10-31.png')
  const image = await png.createReadStream()
  const chunks = []
  for await (const chunk of image) {
    chunks.push(chunk)
  }
  const bytes = Buffer.concat(chunks)
  // a PNG of 3 times 1000 x 500 pixels
  expect(bytes.subarray(1, 4).toString()).toBe('PNG')
  expect(bytes.readUInt32BE(16)).toBe(3000)
  expect(bytes.readUInt32BE(20)).toBe(1500)

  const [csv] = await Promise.all([page.waitForEvent('download'), card.getByRole('button', {name: 'CSV'}).click()])
  expect(csv.suggestedFilename()).toBe('usage-rate_all-m3-a8_2026-09-to-2026-10_data-2026-10-31.csv')
  const lines = (await (await csv.createReadStream()).toArray()).join('').split('\n')
  expect(lines[0]).toBe('"month","all nodes","m3","a8"')
  expect(lines).toHaveLength(3)
})

test('offers to build the statistics when they do not exist yet', async ({ page }) => {
  let built = false
  const summaryRoutes = {
    ...userRoutes(ADMIN),
    'GET /statistics/summary': () => built ? usageSummary() : {status: 404, body: {message: 'not built'}},
    'PUT /statistics/summary': () => {
      built = true
      return {}
    },
  }
  await openPortal(page, 'statistics', {clock: NOW, user: admin, routes: summaryRoutes})
  await page.getByRole('button', {name: /Build them now/}).click()
  await expect(page.getByText('Experiments up to 31 October 2026')).toBeVisible()
})

test('refuses the statistics to the users', async ({ page }) => {
  await openPortal(page, 'statistics', {clock: NOW, user: {}, routes: userRoutes()})
  await expect(page).toHaveURL(/\/testbed\/login\?next=(\/|%2F)statistics/)
})
