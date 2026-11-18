import { shallowMount, createLocalVue, RouterLinkStub } from '@vue/test-utils'
import Navbar from '@/components/Navbar'
import { auth } from '@/auth'

vi.mock('@/auth', () => ({
  auth: {loggedIn: false, isAdmin: false, username: '', doLogout: vi.fn()},
}))

// the tooltips of the application (directives.js), not loaded in the specs
const localVue = createLocalVue()
localVue.directive('tooltip', {})

function linkNames (wrapper) {
  return wrapper.findAll(RouterLinkStub).wrappers.map(link => link.props('to').name)
}

function mountNavbar () {
  return shallowMount(Navbar, {localVue, stubs: {RouterLink: RouterLinkStub}})
}

beforeEach(() => {
  Object.assign(auth, {loggedIn: false, isAdmin: false, username: ''})
  auth.doLogout.mockClear()
})

describe('Navbar.vue', () => {
  it('links the pages of the web site', () => {
    const wrapper = mountNavbar()
    const hrefs = wrapper.findAll('.navbar-nav a.nav-link').wrappers.map(link => link.attributes('href'))
    expect(hrefs).toEqual(['/', '/docs/', '/learn/', '/community/publications', '/blog/'])
  })

  it('offers to access the testbed when logged out', () => {
    const wrapper = mountNavbar()
    expect(linkNames(wrapper)).toEqual(['dashboard'])
    expect(wrapper.text()).toContain('Access the testbed')
  })

  it('shows the pages of a user once logged in', () => {
    Object.assign(auth, {loggedIn: true, username: 'alice'})
    const wrapper = mountNavbar()
    expect(linkNames(wrapper)).toEqual(['dashboard', 'experiment', 'resources', 'status', 'account'])
    expect(wrapper.text()).not.toContain('Access the testbed')
  })

  it('adds the administration pages for an admin', () => {
    Object.assign(auth, {loggedIn: true, isAdmin: true, username: 'root'})
    const wrapper = mountNavbar()
    expect(linkNames(wrapper)).toEqual(['allExperiments', 'users', 'statistics', 'dashboard', 'experiment', 'resources', 'status', 'account'])
  })

  it('logs out', async () => {
    Object.assign(auth, {loggedIn: true, username: 'alice'})
    const wrapper = mountNavbar()
    await wrapper.find('a[href=""]').trigger('click')
    expect(auth.doLogout).toHaveBeenCalled()
  })
})
