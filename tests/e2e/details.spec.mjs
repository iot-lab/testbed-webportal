import { test, expect } from '@playwright/test'
import { openPortal } from './api.mjs'
import { NOW, EXPERIMENT, userRoutes } from './fixtures.mjs'

async function openDetails (page, extra = {}) {
  return openPortal(page, 'experiments/123', {clock: NOW, user: {}, routes: {...userRoutes(), ...extra}})
}

test('shows a running experiment and its nodes', async ({ page }) => {
  const api = await openDetails(page)
  for (const node of EXPERIMENT.nodes) {
    await expect(page.getByRole('cell', {name: node, exact: true})).toBeVisible()
  }
  // the firmware, profile and deployment of the first node
  const first = page.getByRole('row', {name: /^m3-1\.saclay/})
  await expect(first.getByRole('cell', {name: 'tutorial_m3.elf'})).toBeVisible()
  await expect(first.getByRole('cell', {name: 'consumption'})).toBeVisible()
  await expect(first.getByRole('cell', {name: 'Success'})).toBeVisible()
  await expect(page.getByText('Running').first()).toBeVisible()
  await expect(page).toHaveScreenshot('experiment-details.png', {fullPage: true})
  expect(api.unmocked).toEqual([])
})

test('resets the nodes of the experiment', async ({ page }) => {
  let command
  await openDetails(page, {
    'POST /experiments/123/nodes/:cmd': ({request}, {cmd}) => {
      command = {cmd, nodes: request.postDataJSON()}
      return {0: request.postDataJSON()}
    },
  })
  await page.getByRole('checkbox').first().check()
  await page.getByRole('button', {name: /Actions on/}).click()
  await page.getByRole('link', {name: 'Reset'}).click()
  await expect.poll(() => command).toEqual({cmd: 'reset', nodes: EXPERIMENT.nodes})
})

test('cancels the experiment after a confirmation', async ({ page }) => {
  let stopped = false
  await openDetails(page, {
    'DELETE /experiments/123': () => {
      stopped = true
      return {id: 123, status: 'Delete request registered'}
    },
  })
  page.once('dialog', dialog => {
    expect(dialog.message()).toEqual('Cancel this experiment?')
    dialog.accept()
  })
  await page.locator('a.btn-outline-danger').first().click()
  await expect.poll(() => stopped).toBe(true)
  await expect(page.getByText('Experiment 123 stopping')).toBeVisible()
})

test('leaves the page from a link of a modal, the next page scrolls', async ({ page }) => {
  await openDetails(page)
  await page.getByRole('row', {name: /^m3-1\.saclay/}).locator('button:has(i.fa-microchip)').click()
  const modal = page.locator('.firmware-modal')
  await expect(modal).toBeVisible()
  await modal.getByRole('link', {name: 'New firmware'}).click()
  await expect(page).toHaveURL(/\/testbed\/resources\/firmware_new/)
  await expect(page.locator('.modal-backdrop')).toHaveCount(0)
  await expect(page.locator('body')).not.toHaveClass(/modal-open/)
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).overflow)).not.toBe('hidden')
})

test('opens the serial port of a node in a terminal', async ({ page }) => {
  const received = []
  await page.routeWebSocket('**/ws/saclay/123/m3-1/serial', ws => {
    ws.onMessage(message => received.push(message))
    ws.send('main(): This is RIOT!\r\n> ')
  })
  await openDetails(page)
  await page.getByRole('row', {name: /^m3-1\.saclay/}).locator('button:has(i.fa-terminal)').click()
  const terminal = page.locator('.xterm-rows')
  await expect(terminal).toContainText('main(): This is RIOT!')
  await page.locator('.xterm').first().click()
  await page.keyboard.type('help')
  await page.keyboard.press('Enter')
  await expect.poll(() => received).toEqual(['help\n'])
  await expect(terminal).toContainText('> help')
})
