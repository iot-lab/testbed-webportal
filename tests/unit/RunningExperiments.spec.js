import { shallowMount, createLocalVue } from '@vue/test-utils'
import VueRouter from 'vue-router'
import RunningExperiments from '@/components/RunningExperiments'
import * as Filters from '@/filters'
vi.mock('@/rest')

const router = new VueRouter()
const localVue = createLocalVue()
localVue.use(VueRouter)
localVue.filter('humanizeDuration', Filters.humanDuration)

describe('RunningExperiments.vue', () => {

  it('should match snapshot', () => {
    const propsData = {
      expList: [{"submitted_duration":20,"submission_date":"2018-09-25T15:02:57Z","nodes":["m3-12.devgrenoble.iot-lab.info","m3-10.devgrenoble.iot-lab.info","m3-13.devgrenoble.iot-lab.info"],"nb_nodes":3,"effective_duration":0,"name":"","stop_date":"1970-01-01T00:00:00Z","id":13308,"state":"Running","scheduled_date":"2018-09-25T15:02:58Z","user":"bformet","start_date":"2018-09-25T15:02:58Z"},{"submitted_duration":60,"submission_date":"2018-09-25T15:03:03Z","nodes":["a8-1.devgrenoble.iot-lab.info","a8-4.devgrenoble.iot-lab.info","a8-17.devgrenoble.iot-lab.info","a8-3.devgrenoble.iot-lab.info","a8-5.devgrenoble.iot-lab.info","a8-7.devgrenoble.iot-lab.info","a8-9.devgrenoble.iot-lab.info","a8-6.devgrenoble.iot-lab.info","a8-2.devgrenoble.iot-lab.info","a8-8.devgrenoble.iot-lab.info"],"nb_nodes":10,"effective_duration":0,"name":"","stop_date":"1970-01-01T00:00:00Z","id":13309,"state":"Running","scheduled_date":"2018-09-25T15:03:04Z","user":"bformet","start_date":"2018-09-25T15:03:04Z"}],
    }
    const wrapper = shallowMount(RunningExperiments, {localVue, router, propsData})
    expect(wrapper.element).toBeDefined()
    expect(wrapper.element).toMatchSnapshot()
  })

  it('formats the experiments and sorts the nodes by site', () => {
    localVue.filter('formatDateTime', Filters.formatDateTime)
    localVue.filter('stripDomain', Filters.stripDomain)
    const exp = {id: 3, user: 'alice', state: 'Running', submitted_duration: 60, effective_duration: 15, start_date: '2026-11-12T09:45:00Z',
      nodes: ['m3-2.saclay.iot-lab.info', 'a8-1.grenoble.iot-lab.info', 'm3-10.grenoble.iot-lab.info']}
    const wrapper = shallowMount(RunningExperiments, {localVue, router, propsData: {expList: [exp]}})
    const vm = wrapper.vm
    expect(vm.showStarted(exp)).toMatch(/^started 2026-11-12/)
    expect(vm.showRemaining(exp)).toMatch(/^remaining /)
    expect(vm.experimentProgress(exp)).toEqual(25)
    expect(vm.experimentProgress({...exp, effective_duration: 90})).toEqual(100)
    expect([...exp.nodes].sort(vm.nodeSortByHostname)).toEqual(
      ['a8-1.grenoble.iot-lab.info', 'm3-10.grenoble.iot-lab.info', 'm3-2.saclay.iot-lab.info'])
    expect(vm.displayNodes(exp)).toEqual('<i>a8-1.grenoble</i>, <i>m3-10.grenoble</i>, <i>m3-2.saclay</i>')
  })

  it('shows all the nodes of an experiment on a click', async () => {
    const exp = {id: 3, user: 'alice', state: 'Running', submitted_duration: 60, effective_duration: 15, start_date: '2026-11-12T09:45:00Z',
      nodes: ['m3-1.saclay.iot-lab.info', 'm3-2.saclay.iot-lab.info']}
    const wrapper = shallowMount(RunningExperiments, {localVue, router, propsData: {expList: [exp]}})
    const nodes = wrapper.find('div.ellipsis-indicator')
    await nodes.find('span').trigger('click')
    expect(nodes.classes()).not.toContain('ellipsis')
    await nodes.trigger('click')
    expect(nodes.classes()).toContain('ellipsis')
  })
})
