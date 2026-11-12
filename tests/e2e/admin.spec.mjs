import { test, expect } from '@playwright/test'
import { openPortal } from './api.mjs'
import { ADMIN, GROUPS, NOW, USERS, userRoutes } from './fixtures.mjs'

const admin = {username: 'root', admin: true}

test('searches the users', async ({ page }) => {
  const routes = {...userRoutes(ADMIN), 'GET /users': ({query}) => USERS.filter(user => !query.search || user.login.includes(query.search))}
  const api = await openPortal(page, 'users', {clock: NOW, user: admin, routes})
  await page.getByPlaceholder('Search for users').fill('bob')
  await page.getByPlaceholder('Search for users').press('Enter')
  await expect(page.getByText('bob@example.org')).toBeVisible()
  await expect(page.getByText('alice@example.org')).toHaveCount(0)
  await expect(page).toHaveScreenshot('admin-users.png', {fullPage: true})
  expect(api.unmocked).toEqual([])
})

test('lists the groups', async ({ page }) => {
  const api = await openPortal(page, 'groups', {clock: NOW, user: admin, routes: userRoutes(ADMIN)})
  for (const group of GROUPS) {
    await expect(page.getByRole('row', {name: new RegExp(`^${group.name} `)})).toBeVisible()
  }
  await expect(page.getByRole('row', {name: /^training /})).toContainText('alice, bob')
  await expect(page).toHaveScreenshot('admin-groups.png', {fullPage: true})
  expect(api.unmocked).toEqual([])
})

test('shows the form of a new user with its comboboxes', async ({ page }) => {
  const api = await openPortal(page, 'users/add', {clock: NOW, user: admin, routes: userRoutes(ADMIN)})
  const category = page.getByRole('tabpanel', {name: 'Single account'}).locator('.multiselect').filter({hasText: 'Category'})
  await expect(category).toBeVisible()
  // the style sheet of vue-multiselect comes with every page that has a
  // combobox, not only with the new experiment page: its box and its arrow
  await expect(category.locator('.multiselect__tags')).toHaveCSS('padding-left', '8px')
  await expect(category.locator('.multiselect__select')).toHaveCSS('position', 'absolute')
  await expect(page).toHaveScreenshot('admin-add-user.png', {fullPage: true})
  expect(api.unmocked).toEqual([])
})

test('refuses the admin pages to the users', async ({ page }) => {
  await openPortal(page, 'users', {clock: NOW, user: {}, routes: userRoutes()})
  await expect(page).toHaveURL(/\/testbed\/login\?next=(\/|%2F)users/)
})
