import { shallowMount, createLocalVue } from '@vue/test-utils'
import VueRouter from 'vue-router'
import Notifications from 'vue-notification'
import ExperimentDetails from '@/views/ExperimentDetails'
import { iotlab } from '@/rest'
import * as Filters from '@/filters'

vi.mock('@/rest')
iotlab.getExperiment = vi.fn().mockResolvedValue({"submitted_duration":20,"nb_nodes":2,"stop_date":"2017-01-16T14:22:41Z","type":"physical","firmwareassociations":[{"nodes":["m3-12.saclay.iot-lab.info","m3-9.saclay.iot-lab.info"],"firmwarename":"tutorial_m3.elf"}],"scheduled_date":"1970-01-01T00:00:00Z","submission_date":"2017-01-16T14:02:21Z","nodes":["m3-9.saclay.iot-lab.info","m3-12.saclay.iot-lab.info"],"effective_duration":20,"name":"test1","id":58099,"state":"Terminated","user":"formet","start_date":"2017-01-16T14:02:23Z"})
iotlab.getExperimentDeployment = vi.fn().mockResolvedValue({"0":["m3-9.saclay.iot-lab.info","m3-12.saclay.iot-lab.info"]})
// called by the page once the experiment is loaded
iotlab.getExperimentNodes = vi.fn().mockResolvedValue([])
iotlab.getMonitoringProfiles = vi.fn().mockResolvedValue([])

const localVue = createLocalVue()
localVue.use(VueRouter)
localVue.use(Notifications)
const router = new VueRouter()

localVue.filter('formatDateTimeSec', Filters.formatDateTimeSec)
localVue.filter('humanizeDuration', Filters.humanDuration)
localVue.filter('stateBadgeClass', Filters.stateBadgeClass)

describe('ExperimentDetails.vue', () => {

  it('should match snapshot', async () => {
    const wrapper = await shallowMount(ExperimentDetails, {localVue, router, propsData: {
      id: 58099,
    }})
    await wrapper.vm.$nextTick() // wait for promise to resolve
    await wrapper.vm.$nextTick() // wait for promise to resolve
    await wrapper.vm.$nextTick() // wait for promise to resolve
    expect(wrapper.element).toBeDefined()
    expect(wrapper.element).toMatchSnapshot()
  })

  async function mountLoaded () {
    const wrapper = shallowMount(ExperimentDetails, {localVue, router, propsData: {
      id: 58099,
    }})
    await wrapper.vm.$nextTick()
    await wrapper.vm.$nextTick()
    await wrapper.vm.$nextTick()
    return wrapper
  }

  function deploymentIcons (wrapper) {
    const icons = wrapper.findAll('td.text-center i.fa').wrappers
    return Object.fromEntries(icons.map(icon => [icon.attributes('aria-label'), icon.classes()]))
  }

  it('shows the deployment status of the nodes as icons', async () => {
    const wrapper = await mountLoaded()
    // assigned, not setData: setData merges the objects
    wrapper.vm.deploymentStatus = {"0": ["m3-9.saclay.iot-lab.info"], "1": ["m3-12.saclay.iot-lab.info"]}
    await wrapper.vm.$nextTick()
    const icons = deploymentIcons(wrapper)
    expect(icons.Success).toEqual(expect.arrayContaining(['fa-check', 'text-success']))
    expect(icons.Error).toEqual(expect.arrayContaining(['fa-xmark', 'text-danger']))

    wrapper.vm.deploymentStatus = {"0": ["m3-9.saclay.iot-lab.info"]}
    await wrapper.vm.$nextTick()
    expect(deploymentIcons(wrapper).Unknown).toEqual(expect.arrayContaining(['fa-question', 'text-body-secondary']))
  })

  it('shows no deployment icon before the deployment is known', async () => {
    const wrapper = await mountLoaded()
    wrapper.vm.deploymentStatus = undefined
    await wrapper.vm.$nextTick()
    expect(wrapper.findAll('td.text-center i.fa').length).toBe(0)
  })

  it('closes the terminals at the end of the experiment', () => {
    const wrapper = shallowMount(ExperimentDetails, {localVue, router, propsData: {
      id: 58099,
    }})
    const opened = {attached: true, disconnect: vi.fn(), detach: vi.fn()}
    const closed = {attached: false, disconnect: vi.fn(), detach: vi.fn()}
    wrapper.vm.$refs.term_a = [opened]
    wrapper.vm.$refs.term_b = [closed]
    wrapper.vm.$options.watch.showNodesCommands.call(wrapper.vm, false)
    expect(opened.disconnect).toHaveBeenCalled()
    expect(opened.detach).toHaveBeenCalled()
    expect(closed.detach).not.toHaveBeenCalled()
  })

})
