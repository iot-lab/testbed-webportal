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
