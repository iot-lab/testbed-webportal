import { shallowMount, createLocalVue } from '@vue/test-utils'
import VueRouter from 'vue-router'
import UserAccount from '@/views/UserAccount'
import { iotlab } from '@/rest'
vi.mock('@/rest')
iotlab.getSSHkeys = vi.fn().mockResolvedValue([])
iotlab.getUserInfo = vi.fn().mockResolvedValue({"firstName":"Benoit","lastName":"Formet","email":"benoit.formet@inria.fr","organization":"Inria Saclay","city":"Paris","country":"France","login":"formet","status":"active","category":"Academic","groups":["admin"]})

const localVue = createLocalVue()
localVue.use(VueRouter)
const router = new VueRouter()

const errors = {
  has: vi.fn(),
  first: vi.fn(),
}

describe('UserAccount.vue', () => {

  it('should match snapshot', () => {
    const wrapper = shallowMount(UserAccount, {localVue, router, mocks: {errors}})
    expect(wrapper.element).toBeDefined()
    expect(wrapper.element).toMatchSnapshot()
  })

})
