import { shallowMount, createLocalVue } from '@vue/test-utils'
import VueRouter from 'vue-router'
import Map3d from '@/components/Map3d'
import { map3d } from '@/assets/map3d/map3d'
vi.mock('@/rest')

const localVue = createLocalVue()
localVue.use(VueRouter)
const router = new VueRouter()

describe('Map3d.vue', () => {

  it('should match snapshot', () => {
    const wrapper = shallowMount(Map3d, {localVue, router})
    expect(wrapper.element).toBeDefined()
    expect(wrapper.element).toMatchSnapshot()
  })

  it('starts the map from its own selection, not the one of the page before', () => {
    const setSelectedNodes = vi.spyOn(map3d, 'setSelectedNodes')
    const nodes = [{network_address: 'm3-1.grenoble.iot-lab.info'}]

    shallowMount(Map3d, {localVue, router, propsData: {value: nodes}})
    expect(setSelectedNodes).toHaveBeenLastCalledWith(nodes)

    shallowMount(Map3d, {localVue, router})
    expect(setSelectedNodes).toHaveBeenLastCalledWith([])
    setSelectedNodes.mockRestore()
  })

  it('lists the views of a site chosen while the map is hidden', async () => {
    const wrapper = shallowMount(Map3d, {localVue, router, propsData: {shows: false}})

    await wrapper.setProps({nodes: [{site: 'saclay', network_address: 'm3-1.saclay.iot-lab.info'}]})
    const views = wrapper.findAll('option').wrappers
    expect(views.map(view => view.text())).toEqual(['Default', 'Basement', 'Room 1', 'Room 2'])
    expect(views.filter(view => view.element.selected)).toEqual([])
  })

  it('gives the map the selection that its page changes', async () => {
    const setSelectedNodes = vi.spyOn(map3d, 'setSelectedNodes')
    const wrapper = shallowMount(Map3d, {localVue, router})
    const nodes = [{network_address: 'm3-2.grenoble.iot-lab.info'}]

    await wrapper.setProps({value: nodes})
    expect(setSelectedNodes).toHaveBeenLastCalledWith(nodes)
    setSelectedNodes.mockRestore()
  })

})
