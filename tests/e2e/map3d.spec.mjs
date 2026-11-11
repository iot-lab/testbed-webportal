import { test, expect } from '@playwright/test'
import { openPortal } from './api.mjs'
import { NOW, userRoutes } from './fixtures.mjs'

test('shows the nodes of a site in 3D and their details under the mouse', async ({ page }) => {
  await openPortal(page, 'status', {clock: NOW, user: {}, routes: userRoutes()})
  await page.getByText('view on site map').click()
  await expect(page.getByText('Select a site to view its map')).toBeVisible()
  await page.locator('#map').getByRole('link', {name: 'saclay'}).click()
  const canvas = page.locator('#map3d canvas')
  await expect(canvas).toBeVisible()
  await expect(canvas).toHaveScreenshot('map3d-saclay.png')
  // the details of a node show when the mouse is over it: the nodes are
  // around (540-570, 125) of the canvas, as in the screenshot
  const box = await canvas.boundingBox()
  const info = page.locator('#nodeInfo')
  let found = ''
  for (let y = 122; y <= 128 && !found; y += 1) {
    for (let x = 530; x <= 575 && !found; x += 1) {
      await page.mouse.move(box.x + x, box.y + y)
      found = await info.innerText()
    }
  }
  expect(found).toMatch(/(m3|st-lrwan1)-\d\.saclay\.iot-lab\.info/)
})
