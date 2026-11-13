import { test, expect } from '@playwright/test'
import { openPortal } from './api.mjs'
import { NOW, userRoutes } from './fixtures.mjs'

// the experiment.json part of the multipart body of the submission
function experimentJson (request) {
  const body = request.postDataBuffer().toString()
  const part = body.split(/\r\n/).findIndex(line => line.includes('name="experiment.json"'))
  return JSON.parse(body.split(/\r\n/).slice(part).find(line => line.startsWith('{')))
}

async function openForm (page) {
  let submitted
  const routes = {
    ...userRoutes(),
    'POST /experiments': ({request}) => {
      submitted = experimentJson(request)
      return {id: 125}
    },
  }
  const api = await openPortal(page, 'experiment', {clock: NOW, user: {}, routes})
  await page.getByPlaceholder('New experiment').fill('lora_mesh')
  await page.getByRole('link', {name: /Nodes/}).click()
  return {api, submitted: () => submitted}
}

test('submits an experiment on nodes chosen by their properties', async ({ page }) => {
  const {api, submitted} = await openForm(page)
  const props = page.locator('#list-byprop')
  await props.locator('select').nth(0).selectOption('st-lrwan1:sx1276')
  await props.locator('select').nth(1).selectOption('saclay')
  await props.locator('select').nth(2).selectOption('2')
  await props.getByRole('button', {name: 'Add to experiment'}).click()
  await expect(page).toHaveScreenshot('new-experiment-alias.png', {fullPage: true})
  await page.getByRole('button', {name: 'Submit experiment'}).click()
  await expect(page).toHaveURL(/\/testbed\/dashboard/)
  expect(submitted()).toMatchObject({
    type: 'alias',
    name: 'lora_mesh',
    duration: 20,
    nodes: [{alias: 1, nbnodes: 2, properties: {archi: 'st-lrwan1:sx1276', site: 'saclay', mobile: false}}],
  })
  expect(api.unmocked).toEqual([])
})

test('submits an experiment on nodes chosen by their ids', async ({ page }) => {
  const {api, submitted} = await openForm(page)
  await page.getByRole('tab', {name: 'node id'}).click()
  const ids = page.locator('#list-byid')
  await ids.locator('select').nth(0).selectOption('grenoble')
  await ids.locator('select').nth(1).selectOption('m3:at86rf231')
  await ids.getByPlaceholder('IDs (e.g. 1-5+7)').fill('1-3+5')
  await ids.getByRole('button', {name: 'Add to experiment'}).click()
  await expect(page.getByText('4 nodes selected')).toBeVisible()
  await page.getByRole('button', {name: 'Submit experiment'}).click()
  await expect(page).toHaveURL(/\/testbed\/dashboard/)
  expect(submitted()).toMatchObject({
    type: 'physical',
    name: 'lora_mesh',
    nodes: ['m3-1.grenoble.iot-lab.info', 'm3-2.grenoble.iot-lab.info', 'm3-3.grenoble.iot-lab.info', 'm3-5.grenoble.iot-lab.info'],
  })
  expect(api.unmocked).toEqual([])
})

test('shows the ids of the nodes of a site and architecture, a click copies them', async ({ page }) => {
  await openForm(page)
  await page.getByRole('tab', {name: 'node id'}).click()
  const ids = page.locator('#list-byid')
  await ids.locator('select').nth(0).selectOption('grenoble')
  await ids.locator('select').nth(1).selectOption('m3:at86rf231')
  await ids.getByPlaceholder('IDs (e.g. 1-5+7)').focus()
  // the tooltip of the tab can show too
  const popover = page.locator('.popover')
  await expect(popover).toContainText('Available node ids')
  await expect(popover).toContainText('Suspected')
  await popover.getByText('1+2+3+4+5').click()
  await expect(ids.getByPlaceholder('IDs (e.g. 1-5+7)')).toHaveValue('1+2+3+4+5')
})

test('keeps the firmware menu open while its tabs change, closes it on a choice', async ({ page }) => {
  await openForm(page)
  const props = page.locator('#list-byprop')
  await props.locator('select').nth(0).selectOption('m3:at86rf231')
  await props.locator('select').nth(1).selectOption('grenoble')
  await props.locator('select').nth(2).selectOption('2')
  await props.getByRole('button', {name: 'Add to experiment'}).click()
  const badge = page.locator('.badge-tag:has(i.fa-microchip)').first()
  await badge.click()
  const menu = page.locator('.dropdown-menu.show')
  await expect(menu).toContainText('Assign a firmware')
  await menu.getByRole('tab', {name: 'Presets'}).click()
  await expect(menu.getByRole('tab', {name: 'Presets'})).toHaveClass(/active/)
  await expect(menu).toBeVisible()
  await menu.getByRole('link', {name: 'iotlab-m3-default'}).click()
  await expect(page.locator('.dropdown-menu.show')).toHaveCount(0)
  await expect(badge).toContainText('iotlab-m3-default')
})

test('opens the date picker under its field when scheduled, closes it when the field loses the focus', async ({ page }) => {
  await openPortal(page, 'experiment', {clock: NOW, user: {}, routes: userRoutes()})
  await page.getByText('Scheduled', {exact: true}).click()
  const field = page.locator('#datetimepicker1')
  const picker = page.locator('.bootstrap-datetimepicker-widget')
  await expect(picker).toBeVisible()
  await expect(field).toBeFocused()
  const fieldBox = await field.boundingBox()
  const pickerBox = await picker.boundingBox()
  expect(pickerBox.y).toBeGreaterThanOrEqual(fieldBox.y + fieldBox.height)
  // a click in the picker keeps it open, the time of the clock kept
  await picker.getByRole('cell', {name: '20', exact: true}).click()
  await expect(field).toHaveValue('2026-11-20 11:00')
  await expect(picker).toBeVisible()
  await page.getByPlaceholder('New experiment').click()
  await expect(picker).toBeHidden()
})

test('submits an experiment scheduled at a date', async ({ page }) => {
  const {api, submitted} = await openForm(page)
  await page.getByRole('tab', {name: 'node id'}).click()
  const ids = page.locator('#list-byid')
  await ids.locator('select').nth(0).selectOption('grenoble')
  await ids.locator('select').nth(1).selectOption('m3:at86rf231')
  await ids.getByPlaceholder('IDs (e.g. 1-5+7)').fill('1-2')
  await ids.getByRole('button', {name: 'Add to experiment'}).click()
  // the card of the schedule, closed by the one of the nodes
  await page.getByRole('link', {name: /Schedule/}).click()
  await page.getByText('Scheduled', {exact: true}).click()
  const start = page.locator('#datetimepicker1')
  await start.fill('2026-11-20 10:00')
  await start.press('Tab')
  await page.getByRole('button', {name: 'Submit experiment'}).click()
  await expect(page).toHaveURL(/\/testbed\/dashboard/)
  // 10:00 in Paris, the time zone of the browser
  expect(submitted()).toMatchObject({type: 'physical', reservation: Date.UTC(2026, 10, 20, 9, 0) / 1000})
  expect(api.unmocked).toEqual([])
})

test('opens with the nodes of its address, on the tab of the nodes chosen by name', async ({ page }) => {
  let submitted
  const routes = {
    ...userRoutes(),
    'POST /experiments': ({request}) => {
      submitted = experimentJson(request)
      return {id: 125}
    },
  }
  // a "+" typed in an address is read as a space; m3-6 is Suspected, m3-40 does not exist
  const address = 'experiment?nodes=grenoble,m3,1-2+6&nodes=saclay,st-lrwan1,2&nodes=grenoble,m3,40'
  const api = await openPortal(page, address, {clock: NOW, user: {}, routes})
  await expect(page.getByText('4 nodes selected')).toBeVisible()
  await expect(page.getByText('Unknown nodes left out')).toContainText('grenoble,m3,40')
  await expect(page.getByText('Nodes added that are not available now')).toContainText('Suspected: grenoble,m3,6')
  await page.getByPlaceholder('New experiment').fill('from_the_map')

  await page.getByRole('link', {name: /Nodes/}).click()
  await expect(page.getByRole('tab', {name: 'host name / map'})).toHaveClass(/active/)
  await expect(page.getByRole('tab', {name: 'node properties'})).not.toHaveClass(/active/)
  await expect(page.getByText('Pick nodes from the list')).toBeVisible()

  await page.getByRole('button', {name: 'Submit experiment'}).click()
  await expect(page).toHaveURL(/\/testbed\/dashboard/)
  expect(submitted).toMatchObject({
    type: 'physical',
    name: 'from_the_map',
    nodes: [
      'm3-1.grenoble.iot-lab.info',
      'm3-2.grenoble.iot-lab.info',
      'm3-6.grenoble.iot-lab.info',
      'st-lrwan1-2.saclay.iot-lab.info',
    ],
  })
  expect(api.unmocked).toEqual([])
})
