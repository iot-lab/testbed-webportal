import { shallowMount, createLocalVue } from '@vue/test-utils'
import VueRouter from 'vue-router'
import AdminExperiments from '@/views/AdminExperiments'
import { iotlab } from '@/rest'
vi.mock('@/rest')
iotlab.getAllExperimentsCount = vi.fn().mockResolvedValue({running: 0, terminated: 0, upcoming: 0})

const localVue = createLocalVue()
localVue.use(VueRouter)
const router = new VueRouter()

describe('AdminExperiments.vue', () => {

  it('should match snapshot', () => {
    const wrapper = shallowMount(AdminExperiments, {localVue, router})
    expect(wrapper.element).toBeDefined()
    expect(wrapper.element).toMatchSnapshot()
  })

})
