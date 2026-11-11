import { shallowMount, createLocalVue } from '@vue/test-utils'
import VueRouter from 'vue-router'
import AdminAddUser from '@/views/AdminAddUser'
vi.mock('@/rest')

// Cannot test using VeeValidate due to a bug, should try different lib versions or wait for a fix
// https://github.com/vuejs/vue-test-utils/issues/829
//
// workaround:
// localVue.use(VeeValidate)
const errors = {
  has: vi.fn(),
  first: vi.fn(),
}

const localVue = createLocalVue()
localVue.use(VueRouter)
const router = new VueRouter()

describe('AdminAddUser.vue', () => {

  it('should match snapshot', () => {
    const wrapper = shallowMount(AdminAddUser, {localVue, router, mocks: {errors}})
    expect(wrapper.element).toBeDefined()
    expect(wrapper.element).toMatchSnapshot()
  })

  it('clears the users it gives to the forms', async () => {
    const clean = vi.fn()
    const $validator = {reset: vi.fn()}
    const UserForm = {props: ['user'], methods: {clean}, render: h => h('div')}
    const wrapper = shallowMount(AdminAddUser, {localVue, router, mocks: {errors, $validator}, stubs: {UserForm}})
    const [single, several] = wrapper.findAllComponents(UserForm).wrappers
    Object.assign(wrapper.vm.user, {login: 'alice', email: 'alice@example.org'})
    Object.assign(wrapper.vm.users, {groups: ['admin']})
    wrapper.vm.baseLogin = 'student'

    await wrapper.findAll('button[type=reset]').at(0).trigger('click')
    expect(wrapper.vm.user).toEqual({sshkeys: ['']})
    expect(single.props('user')).toBe(wrapper.vm.user)

    await wrapper.findAll('button[type=reset]').at(1).trigger('click')
    expect(wrapper.vm.users).toMatchObject({sshkeys: [''], groups: ['training']})
    expect(several.props('user')).toBe(wrapper.vm.users)
    expect(wrapper.vm.baseLogin).toEqual('')
    expect(clean).toHaveBeenCalledTimes(2)
    expect($validator.reset).toHaveBeenCalled()
  })
})
