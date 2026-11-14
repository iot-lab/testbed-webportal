import { test, expect } from '@playwright/test'
import { openPortal } from './api.mjs'
import { NODES, NODES_IDS, NOW, SITES, userRoutes } from './fixtures.mjs'
import { hoverNode, mapPixels } from './map.mjs'

// The m3 nodes of strasbourg, a site without views of its own (the map looks
// at the nodes from the south), at the corners of a square, in states that
// tell them apart on the map: m3-1 Busy (orange), m3-2 Alive (green), m3-3
// Suspected (red), m3-4 Dead (grey)
const SITE = 'strasbourg'
const POSITIONS = {'m3-1': [1, 1], 'm3-2': [4, 1], 'm3-3': [4, 4], 'm3-4': [1, 4]}
const STATES = {'m3-1': 'Busy', 'm3-2': 'Alive', 'm3-3': 'Suspected', 'm3-4': 'Dead'}
const SITE_NODES = Object.entries(POSITIONS).map(([name, [x, y]], i) => ({
  archi: 'm3:at86rf231',
  site: SITE,
  network_address: `${name}.${SITE}.iot-lab.info`,
  state: STATES[name],
  uid: (0xb000 + i).toString(16),
  x: String(x),
  y: String(y),
  z: '2',
  mobile: 0,
  mobility_type: ' ',
  camera: 0,
}))
const MAP_NODES = [...NODES, ...SITE_NODES]
// the site and its nodes, by archi and state
const SITE_IDS = [...NODES_IDS, {
  site: SITE,
  archis: [{archi: 'm3:at86rf231', states: Object.entries(STATES).map(([name, state]) => ({state, ids: name.split('-').pop()}))}],
}]

const MEASURE = '20261106T220012Z'
const SUMMARY = {
  site: SITE,
  radio: 'ieee802154',
  measure: MEASURE,
  date: '2026-11-06T22:00:12Z',
  oldest: '2026-11-06T22:00:12Z',
  channels: [11, 26],
  powers: [-17, 3],
  default: {channel: 26, power: 3},
  candidates: 4,
  measured: 4,
  links: 7,
}

// the directed links of the measure: tx, rx, PRR, RSSI, LQI. Both ways
// between m3-1 and m3-2, m3-1 and m3-4, m3-2 and m3-3; m3-1 to m3-3 only
const LINKS = [
  ['m3-1', 'm3-2', 0.9, -60, 250],
  ['m3-2', 'm3-1', 0.6, -64, 240],
  ['m3-1', 'm3-4', 0.8, -66, 230],
  ['m3-4', 'm3-1', 0.7, -69, 220],
  ['m3-1', 'm3-3', 0.3, -85, 120],
  ['m3-2', 'm3-3', 0.95, -55, 255],
  ['m3-3', 'm3-2', 0.92, -57, 255],
].map(([tx, rx, prr, rssi, lqi]) => ({
  tx, rx, sent: 50, received: Math.round(prr * 50), prr, rssi, rssi_std: 1.5, rssi_min: rssi - 2, rssi_max: rssi + 2, lqi, measure: MEASURE,
}))

function radioNodes (names) {
  return [...new Set(names)].sort().map(name => ({
    node: name,
    network_address: `${name}.${SITE}.iot-lab.info`,
    x: String(POSITIONS[name][0]),
    y: String(POSITIONS[name][1]),
    z: '2',
    measured: MEASURE,
  }))
}

function configuration (query) {
  return {channel: Number(query.channel), power: Number(query.power)}
}

// GET .../links as the testbed manager answers it: the links of node, those
// inside nodes, or all of them, with a PRR of min_prr and an RSSI of min_rssi
// at least
function links ({query}) {
  const inside = query.nodes ? query.nodes.split(',') : null
  const items = LINKS.filter(link =>
    (query.min_prr === undefined || link.prr >= Number(query.min_prr)) &&
    (query.min_rssi === undefined || link.rssi >= Number(query.min_rssi)) &&
    (!query.node || link.tx === query.node || link.rx === query.node) &&
    (!inside || (inside.includes(link.tx) && inside.includes(link.rx))))
  let names = Object.keys(POSITIONS)
  if (inside) {
    names = inside
  } else if (query.node) {
    names = [query.node, ...items.flatMap(link => [link.tx, link.rx])]
  }
  return {site: SITE, radio: 'ieee802154', configuration: configuration(query), nodes: radioNodes(names), items, truncated: false}
}

// GET .../neighbors: how many nodes each node hears with a PRR of min_prr at
// least; a large site has thousands of links
function neighbors (few) {
  return ({query}) => {
    const minPrr = query.min_prr === undefined ? 0 : Number(query.min_prr)
    const count = (end, name) => few ? LINKS.filter(link => link[end] === name && link.prr >= minPrr).length : 3000
    return {
      site: SITE,
      radio: 'ieee802154',
      configuration: configuration(query),
      items: Object.keys(POSITIONS).map(name => ({
        node: name, network_address: `${name}.${SITE}.iot-lab.info`, measured: MEASURE, hears: count('rx', name), heard_by: count('tx', name),
      })),
    }
  }
}

function radioRoutes (few) {
  return {
    ...userRoutes(),
    'GET /sites': {items: [...SITES, {site: SITE}]},
    'GET /sites/details': {items: SITE_IDS},
    'GET /nodes': {items: MAP_NODES},
    'GET /nodes/ids': {items: SITE_IDS},
    'GET /sites/:site/radio': (call, {site}) => ({items: site === SITE ? [SUMMARY] : []}),
    [`GET /sites/${SITE}/radio/ieee802154/links`]: links,
    [`GET /sites/${SITE}/radio/ieee802154/neighbors`]: neighbors(few),
  }
}

// the links are off until the viewer turns them on with the switch of the box
async function turnLinksOn (page) {
  await page.getByLabel('Radio link settings').check()
}

async function openRadioMap (page, {few = false, on = true} = {}) {
  const api = await openPortal(page, 'status', {clock: NOW, user: {}, routes: radioRoutes(few)})
  await page.getByText('view on site map').click()
  await page.locator('#map').getByRole('link', {name: SITE}).click()
  const canvas = page.locator('#map3d canvas')
  await expect(canvas).toBeVisible()
  // the map goes below the window: its screenshots would scroll the page
  await page.locator('#map').scrollIntoViewIfNeeded()
  if (on) {
    await turnLinksOn(page)
  }
  return {api, canvas, box: await canvas.boundingBox()}
}

const HINT = 'Links of the node under the mouse, or between the selected nodes'

test('shows the links only once the viewer turns them on, and keeps the choice', async ({ page }) => {
  const {api, canvas, box} = await openRadioMap(page, {on: false})
  await expect(page.getByLabel('Radio link settings')).not.toBeChecked()
  await expect(page.getByLabel('Channel')).toHaveCount(0)
  await expect(page.locator('#linksInfo')).toHaveCount(0)
  expect(await hoverNode(page, box, (await mapPixels(page, canvas, 'busy')).points[0])).not.toBe(null)
  expect(await mapPixels(page, canvas, 'violet')).toBe(null)
  expect(api.requests.filter(call => /\/(links|neighbors)$/.test(call.path))).toEqual([])

  // the mouse left the node for the switch
  await turnLinksOn(page)
  await expect(page.locator('#linksInfo')).toHaveText(HINT)
  await expect(page.getByLabel('Channel')).toHaveValue('26')
  expect(await hoverNode(page, box, (await mapPixels(page, canvas, 'busy')).points[0])).not.toBe(null)
  await expect(page.locator('#linksInfo')).toHaveText('2 links')

  // the choice of the viewer, kept by the browser
  await page.reload()
  await page.getByText('view on site map').click()
  await page.locator('#map').getByRole('link', {name: SITE}).click()
  await expect(page.getByLabel('Radio link settings')).toBeChecked()
  await page.getByLabel('Radio link settings').uncheck()
  await expect(page.getByLabel('Channel')).toHaveCount(0)
  await expect(page.locator('#linksInfo')).toHaveCount(0)
})

test('folds the settings on a phone, under a button of the box', async ({ page }) => {
  await page.setViewportSize({width: 390, height: 844})
  const {canvas, box} = await openRadioMap(page)
  await expect(page.getByLabel('Channel')).toHaveCount(0)
  const bar = await page.locator('#linksBar').boundingBox()
  expect(bar.x).toBeGreaterThanOrEqual(box.x)
  expect(bar.x + bar.width).toBeLessThanOrEqual(box.x + box.width)
  expect(bar.height).toBeLessThan(box.height / 4)
  // at the bottom of the map, below the text of the links (two lines here)
  const info = await page.locator('#linksInfo').boundingBox()
  expect(bar.y).toBeGreaterThan(info.y + info.height)
  expect(bar.y + bar.height).toBeLessThanOrEqual(box.y + box.height)
  expect(await mapPixels(page, canvas, 'violet')).toBe(null)

  await page.getByRole('button', {name: 'Show the settings'}).click()
  await expect(page.getByLabel('Channel')).toHaveValue('26')
  const open = await page.locator('#linksBar').boundingBox()
  expect(open.y).toBeGreaterThan(info.y + info.height)
  expect(open.y + open.height).toBeLessThanOrEqual(box.y + box.height)
  await page.getByRole('button', {name: 'Hide the settings'}).click()
  await expect(page.getByLabel('Channel')).toHaveCount(0)
})

test('draws the links of the node under the mouse, with the selectors of the measures', async ({ page }) => {
  const {api, canvas, box} = await openRadioMap(page)
  await expect(page.getByLabel('Channel')).toHaveValue('26')
  await expect(page.getByText('Data of 2026-11-06')).toBeVisible()
  await expect(page.locator('#linksInfo')).toHaveText(HINT)
  expect(await mapPixels(page, canvas, 'violet')).toBe(null)

  expect(await hoverNode(page, box, (await mapPixels(page, canvas, 'busy')).points[0])).not.toBe(null)
  await expect(page.locator('#linksInfo')).toHaveText('2 links')
  await expect(page.locator('#map')).toHaveScreenshot('radio-links-node.png')
  expect(await mapPixels(page, canvas, 'violet')).not.toBe(null)
  expect(api.requests.filter(call => call.path.endsWith('/links')).map(call => call.query)).toEqual([
    {channel: '26', power: '3', node: 'm3-1'},
  ])
  expect(api.unmocked).toEqual([])
})

test('draws the links between the nodes selected on the map', async ({ page }) => {
  const {canvas, box} = await openRadioMap(page)
  const busy = await hoverNode(page, box, (await mapPixels(page, canvas, 'busy')).points[0])
  await page.mouse.click(box.x + busy[0], box.y + busy[1])
  const alive = await hoverNode(page, box, (await mapPixels(page, canvas, 'alive')).points[0])
  await page.mouse.click(box.x + alive[0], box.y + alive[1])
  await expect(page.getByText('2 nodes selected')).toBeVisible()

  // the mouse on no node
  await page.mouse.move(box.x + 5, box.y + 5)
  await expect(page.locator('#linksInfo')).toHaveText('1 link between the 2 selected nodes')
  await expect(canvas).toHaveScreenshot('radio-links-selection.png')
})

test('draws all the links of a site when they are few, above the threshold chosen', async ({ page }) => {
  const {api, canvas} = await openRadioMap(page, {few: true})
  await expect(page.locator('#linksInfo')).toHaveText('3 links of the site')
  await expect(canvas).toHaveScreenshot('radio-links-site.png')

  await page.getByLabel('At least').selectOption({label: '90 %'})
  await expect(page.locator('#linksInfo')).toHaveText('1 link of the site, PRR at least 90 %')
  expect(api.requests.filter(call => call.path.endsWith('/links')).map(call => call.query)).toEqual([
    {channel: '26', power: '3'},
    {channel: '26', power: '3', min_prr: '0.9'},
  ])
  expect(api.unmocked).toEqual([])
})

test('draws the links on the map of the experiment form, its selectors on the map', async ({ page }) => {
  const api = await openPortal(page, 'experiment', {clock: NOW, user: {}, routes: radioRoutes(false)})
  await page.getByRole('link', {name: /Nodes/}).click()
  await page.getByRole('tab', {name: 'host name / map'}).click()
  await page.locator('#list-byname select').first().selectOption(SITE)
  await page.getByText('View/select nodes on map').click()
  const canvas = page.locator('#map3d canvas')
  await expect(canvas).toBeVisible()
  await page.locator('#map').scrollIntoViewIfNeeded()
  const box = await canvas.boundingBox()
  await turnLinksOn(page)
  await expect(page.locator('#linksInfo')).toHaveText(HINT)

  // the selectors in a box inside the map, on its right
  const bar = await page.locator('#linksBar').boundingBox()
  expect(bar.x).toBeGreaterThan(box.x + box.width / 2)
  expect(bar.x + bar.width).toBeLessThan(box.x + box.width)
  expect(bar.y).toBeGreaterThan(box.y)
  expect(bar.y + bar.height).toBeLessThan(box.y + box.height)

  const busy = await hoverNode(page, box, (await mapPixels(page, canvas, 'busy')).points[0])
  expect(busy).not.toBe(null)
  await expect(page.locator('#linksInfo')).toHaveText('2 links')
  expect(await mapPixels(page, canvas, 'violet')).not.toBe(null)
  await expect(page.locator('#map')).toHaveScreenshot('radio-links-form.png')

  // a click on the node adds it to the nodes of the form, as without links
  await page.mouse.click(box.x + busy[0], box.y + busy[1])
  await expect(page.locator('#list-byname .multiselect__tags .badge-tag')).toHaveText(/m3-1\.strasbourg/)
  expect(api.unmocked).toEqual([])
})

test('shows no selectors of links for a site without radio measures', async ({ page }) => {
  await openPortal(page, 'status', {clock: NOW, user: {}, routes: userRoutes()})
  await page.getByText('view on site map').click()
  await page.locator('#map').getByRole('link', {name: 'saclay'}).click()
  await expect(page.locator('#map3d canvas')).toBeVisible()
  await expect(page.locator('#linksInfo')).toHaveCount(0)
  await expect(page.getByLabel('Channel')).toHaveCount(0)
})
