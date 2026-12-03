// The login asked by the pages of the users
import router from '@/router'
import { auth } from '@/auth'

vi.mock('@/auth', () => ({auth: {loggedIn: false, isAdmin: false}}))

// The route reached from a location: a navigation that the guard redirects
// is given up, the one to the login page ends once this page is loaded
async function go (location, name, query) {
  router.push(location, () => {}, () => {})
  // the page is loaded when visited (dynamic import): more than the 1 s of
  // waitFor when the whole suite runs in parallel
  await vi.waitFor(() => {
    expect(router.currentRoute.name).toEqual(name)
    expect(router.currentRoute.query).toEqual(query)
  }, {timeout: 5000})
}

describe('router', () => {
  afterEach(() => {
    auth.loggedIn = false
    auth.isAdmin = false
  })

  it('sends a visitor to the login, which keeps the page asked and its query', async () => {
    await go('/experiment?nodes=grenoble,m3,1-3%2B7&nodes=saclay,a8,1', 'login',
      {next: '/experiment?nodes=grenoble,m3,1-3%2B7&nodes=saclay,a8,1'})
  })

  it('sends a user who is not an administrator to the login for the admin pages', async () => {
    auth.loggedIn = true
    await go('/users', 'login', {next: '/users'})
  })

  it('opens the page asked by a logged in user, with its query', async () => {
    auth.loggedIn = true
    await go('/experiment?nodes=grenoble,m3,1-3%2B7', 'experiment', {nodes: 'grenoble,m3,1-3+7'})
  })
})
