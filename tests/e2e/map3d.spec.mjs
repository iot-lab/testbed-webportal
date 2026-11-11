import { test, expect } from '@playwright/test'
import { openPortal } from './api.mjs'
import { NOW, userRoutes } from './fixtures.mjs'

// The Busy nodes (orange) of a screenshot of the map, decoded in the page:
// their pixels, the center and the size of their bounding box
async function busyNodes (page, canvas) {
  const png = await canvas.screenshot()
  return page.evaluate(async url => {
    const image = new Image()
    image.src = url
    await image.decode()
    const context = Object.assign(document.createElement('canvas'), {width: image.width, height: image.height}).getContext('2d')
    context.drawImage(image, 0, 0)
    const {data, width, height} = context.getImageData(0, 0, image.width, image.height)
    const points = []
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = 4 * (y * width + x)
        if (data[i] > 180 && data[i + 1] > 70 && data[i + 1] < 170 && data[i + 2] < 90) points.push([x, y])
      }
    }
    if (points.length === 0) return null
    const xs = points.map(point => point[0])
    const ys = points.map(point => point[1])
    const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
    return {points, x: (left + right) / 2, y: (top + bottom) / 2, width: right - left}
  }, 'data:image/png;base64,' + png.toString('base64'))
}

// puts the mouse over the node of a pixel: the nodes are about 2 pixels wide,
// a few positions around it are tried. Returns the position over the node
async function hoverNode (page, box, [x, y]) {
  for (const dy of [0.5, 0, 1, -0.5]) {
    for (const dx of [0.5, 0, 1, -0.5]) {
      await page.mouse.move(box.x + x + dx, box.y + y + dy)
      if (await page.locator('#nodeInfo').innerText()) {
        return [x + dx, y + dy]
      }
    }
  }
  return null
}

async function drag (page, box, from, to, button) {
  await page.mouse.move(box.x + from[0], box.y + from[1])
  await page.mouse.down({button})
  await page.mouse.move(box.x + to[0], box.y + to[1], {steps: 5})
  await page.mouse.up({button})
}

async function openStatusMap (page) {
  await openPortal(page, 'status', {clock: NOW, user: {}, routes: userRoutes()})
  await page.getByText('view on site map').click()
  await expect(page.getByText('Select a site to view its map')).toBeVisible()
  await page.locator('#map').getByRole('link', {name: 'saclay'}).click()
  const canvas = page.locator('#map3d canvas')
  await expect(canvas).toBeVisible()
  // the canvas goes below the window: its screenshots would scroll the page
  await canvas.scrollIntoViewIfNeeded()
  return {canvas, box: await canvas.boundingBox()}
}

test('shows the nodes of a site in 3D and their details under the mouse', async ({ page }) => {
  const {canvas, box} = await openStatusMap(page)
  await expect(canvas).toHaveScreenshot('map3d-saclay.png')
  expect(await hoverNode(page, box, (await busyNodes(page, canvas)).points[0])).not.toBe(null)
  await expect(page.locator('#nodeInfo')).toContainText(/(m3|st-lrwan1)-[12]\.saclay\.iot-lab\.info/)
  await expect(page.locator('#nodeInfo')).toContainText('Busy')
})

test('rotates with the left button, zooms with the wheel, moves with the other buttons', async ({ page }) => {
  const {canvas, box} = await openStatusMap(page)
  const start = await busyNodes(page, canvas)

  // the wheel forward zooms in: the nodes spread out
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.wheel(0, -400)
  const zoomed = await busyNodes(page, canvas)
  expect(zoomed.width).toBeGreaterThan(start.width)

  // the middle button moves the view with the mouse
  await drag(page, box, [500, 300], [600, 300], 'middle')
  const right = await busyNodes(page, canvas)
  expect(right.x).toBeGreaterThan(zoomed.x + 20)
  expect(Math.abs(right.y - zoomed.y)).toBeLessThan(5)

  // the right button too
  await drag(page, box, [500, 300], [500, 360], 'right')
  const down = await busyNodes(page, canvas)
  expect(down.y).toBeGreaterThan(right.y + 10)
  expect(Math.abs(down.x - right.x)).toBeLessThan(5)

  // the left button rotates the view around the vertical axis: the nodes,
  // along the x axis, look closer together
  await drag(page, box, [500, 300], [530, 300], 'left')
  const rotated = await busyNodes(page, canvas)
  expect(rotated.width).toBeLessThan(down.width)
})

test('selects a node on the map with a click, not with a drag', async ({ page }) => {
  await openPortal(page, 'experiment', {clock: NOW, user: {}, routes: userRoutes()})
  await page.getByRole('link', {name: /Nodes/}).click()
  await page.getByRole('tab', {name: 'host name / map'}).click()
  await page.locator('#list-byname select').first().selectOption('saclay')
  await page.getByText('View/select nodes on map').click()
  const canvas = page.locator('#map3d canvas')
  await expect(canvas).toBeVisible()
  await canvas.scrollIntoViewIfNeeded()
  const box = await canvas.boundingBox()
  const node = await hoverNode(page, box, (await busyNodes(page, canvas)).points[0])
  expect(node).not.toBe(null)
  const tags = page.locator('#list-byname .multiselect__tags .badge-tag')

  // a drag from the node rotates the view and selects nothing
  await drag(page, box, node, [node[0] + 40, node[1]], 'left')
  await expect(tags).toHaveCount(0)

  // back to the view of the site, a click selects the node under the mouse
  await page.getByText('View/select nodes on map').click()
  await page.getByText('View/select nodes on map').click()
  await expect(canvas).toBeVisible()
  await canvas.scrollIntoViewIfNeeded()
  const again = await canvas.boundingBox()
  const position = await hoverNode(page, again, (await busyNodes(page, canvas)).points[0])
  await page.mouse.click(again.x + position[0], again.y + position[1])
  await expect(tags).toHaveCount(1)
  await expect(tags.first()).toContainText(/(m3|st-lrwan1)-[12]\.saclay/)
})
