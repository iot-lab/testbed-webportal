// Mocked REST API of the portal for the end to end tests: the portal is built
// with the API host iotlab.test, the requests to it are answered from a table
// of routes, the requests to other hosts are aborted (no network).

export const API_HOST = 'iotlab.test'

// Logged in user of the tests, the credentials the portal stores at login. Set
// at the first load of the tab only: a logout reloads the page
export async function loginAs (page, {username = 'alice', admin = false} = {}) {
  await page.addInitScript(({username, admin}) => {
    if (sessionStorage.getItem('e2e-login')) {
      return
    }
    sessionStorage.setItem('e2e-login', 'done')
    localStorage.setItem('loggedIn', 'true')
    localStorage.setItem('isAdmin', String(admin))
    localStorage.setItem('username', username)
    localStorage.setItem('apiAuth', JSON.stringify({username, password: 'secret'}))
  }, {username, admin})
}

// Opens a page of the portal at the time of the fixtures, logged in or not,
// with the routes of the API
export async function openPortal (page, path, {clock, user, routes = {}} = {}) {
  if (clock) {
    await page.clock.setFixedTime(clock)
  }
  if (user) {
    await loginAs(page, user)
  }
  const api = await mockApi(page, routes)
  await page.goto(path)
  return api
}

// routes: {'GET /experiments/running': body or (request, match) => body or
// {status, body}}. A path with :name parts matches any value. Returns the list
// of the requests, and of the ones without a route (answered 404)
export async function mockApi (page, routes) {
  const requests = []
  const unmocked = []
  const table = Object.entries(routes).map(([key, answer]) => {
    const [method, path] = key.split(' ')
    const pattern = new RegExp('^' + path.replace(/[.?*+^$()[\]{}|\\]/g, '\\$&').replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$')
    return {method, pattern, answer}
  })

  await page.route('**/*', async route => {
    const request = route.request()
    const url = new URL(request.url())
    if (url.hostname === '127.0.0.1') {
      return route.continue()
    }
    if (url.hostname !== API_HOST || !url.pathname.startsWith('/api/')) {
      return route.abort()
    }
    const path = url.pathname.slice('/api'.length)
    const call = {method: request.method(), path, query: Object.fromEntries(url.searchParams), request}
    requests.push(call)
    const entry = table.find(({method, pattern}) => method === call.method && pattern.test(path))
    if (!entry) {
      unmocked.push(`${call.method} ${path}${url.search}`)
      return route.fulfill({status: 404, json: {message: 'not mocked'}})
    }
    let answer = entry.answer
    if (typeof answer === 'function') {
      answer = await answer(call, path.match(entry.pattern).groups || {})
    }
    if (answer && typeof answer === 'object' && 'status' in answer && 'body' in answer) {
      return route.fulfill({status: answer.status, json: answer.body})
    }
    return route.fulfill({status: 200, json: answer === undefined ? {} : answer})
  })
  return {requests, unmocked}
}
