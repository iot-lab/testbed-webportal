import { shallowMount } from '@vue/test-utils'
import $ from 'jquery'
import { Validator } from 'vee-validate'
import UserForm from '@/components/UserForm'
import { iotlab, email } from '@/rest'
import store from '@/store'

vi.mock('@/rest')

const errors = {has: vi.fn(), first: vi.fn()}

function flush () {
  return new Promise(resolve => setTimeout(resolve))
}

async function mountForm (propsData = {}) {
  const $notify = vi.fn()
  const $validator = {validateAll: vi.fn().mockResolvedValue(true), reset: vi.fn()}
  const wrapper = shallowMount(UserForm, {mocks: {errors, $notify, $validator}, propsData: {user: {email: 'alice@gmail.com'}, ...propsData}})
  await flush()
  return {wrapper, vm: wrapper.vm, $notify, $validator}
}

beforeEach(() => {
  iotlab.getUserGroups.mockResolvedValue([{name: 'training', users: []}])
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('UserForm.vue', () => {
  it('loads the groups unless they are hidden', async () => {
    await mountForm()
    expect(store.groups).toEqual([{name: 'training', users: []}])
    iotlab.getUserGroups.mockClear()
    await mountForm({hidden: ['groups']})
    expect(iotlab.getUserGroups).not.toHaveBeenCalled()
    iotlab.getUserGroups.mockRejectedValue({response: {data: {}}})
    const {$notify} = await mountForm()
    expect($notify).toHaveBeenCalledWith({text: 'Failed to fetch groups', type: 'error'})
  })

  it('refuses the webmail addresses, except for the admins', async () => {
    const extend = vi.spyOn(Validator, 'extend')
    const {vm} = await mountForm()
    const rule = extend.mock.calls.find(call => call[0] === 'noWebMail')[1]
    expect(rule.validate('alice@gmail.com')).toBe(false)
    expect(rule.getMessage()).toContain('<b>gmail.com</b> not allowed')
    email.getDebounceEmail.mockResolvedValue('false')
    expect(await rule.validate('alice@example.org')).toBe(true)
    await vm.$nextTick()
    const admin = (await mountForm({admin: true})).vm
    const adminRule = extend.mock.calls.filter(call => call[0] === 'noWebMail').pop()[1]
    expect(adminRule.validate('root@gmail.com')).toBe(true)
    expect(admin.admin).toBe(true)
  })

  it('checks the disposable addresses, and lets them pass when the check fails', async () => {
    const {vm} = await mountForm()
    email.getDebounceEmail.mockResolvedValue('true')
    expect(await vm.getDebounceEmail('a@mailinator.com')).toBe(false)
    email.getDebounceEmail.mockResolvedValue('false')
    expect(await vm.getDebounceEmail('a@example.org')).toBe(true)
    vi.spyOn(console, 'log').mockImplementation(() => {})
    email.getDebounceEmail.mockRejectedValue(new Error('429'))
    expect(await vm.getDebounceEmail('a@example.org')).toBe(true)
  })

  it('needs a country and a category', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {})
    const {vm} = await mountForm({user: {email: 'a@example.org', country: 'France'}})
    expect(await vm.validate()).toBe(false)
    expect(vm.dirty).toEqual({category: true, country: true})
    const valid = (await mountForm({user: {email: 'a@example.org', country: 'France', category: 'Academic'}})).vm
    expect(await valid.validate()).toBe(true)
    expect(valid.userLabel('Academic')).toBeTruthy()
    valid.clean()
    expect(valid.dirty).toEqual({category: false, country: false})
  })

  it('shows the help of the motivations to the users only', async () => {
    const slideToggle = vi.fn()
    $.fn.slideToggle = slideToggle
    const {vm} = await mountForm()
    vm.toggleMotivations()
    expect(slideToggle).toHaveBeenCalledTimes(1)
    const admin = (await mountForm({admin: true})).vm
    admin.toggleMotivations()
    expect(slideToggle).toHaveBeenCalledTimes(1)
    expect(vm.passwordPolicy).toContain('Password Policy')
  })
})
