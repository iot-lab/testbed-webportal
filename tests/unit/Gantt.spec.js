import { shallowMount, createLocalVue, RouterLinkStub } from '@vue/test-utils'
import Gantt from '@/components/Gantt'
import { iotlab } from '@/rest'
import { auth } from '@/auth'
import * as Filters from '@/filters'

vi.mock('@/rest')

const localVue = createLocalVue()
localVue.filter('stripDomain', Filters.stripDomain)
localVue.directive('tooltip', {})

const NOW = new Date('2026-11-12T10:00:00Z')
const HOUR = 3600

const NODES = [
  {network_address: 'm3-1.saclay.iot-lab.info', state: 'Busy'},
  {network_address: 'm3-2.saclay.iot-lab.info', state: 'Suspected'},
]

const STATES = [
  {network_address: 'm3-2.saclay.iot-lab.info', state: 'Suspected', start_date: '2026-11-12T08:00:00Z', stop_date: '1970-01-01T00:00:00Z'},
  {network_address: 'm3-9.saclay.iot-lab.info', state: 'Dead', start_date: '2026-11-12T08:00:00Z', stop_date: '2026-11-12T09:00:00Z'},
]

const EXPERIMENTS = [
  {id: 123, user: 'alice', name: 'riot', nb_nodes: 1, nodes: ['m3-1.saclay.iot-lab.info', 'm3-7.saclay.iot-lab.info'],
    start_date: '2026-11-12T09:00:00Z', stop_date: '2026-11-12T11:00:00Z', submission_date: '2026-11-12T08:59:00Z', submitted_duration: 120},
  {id: 124, user: 'bob', nb_nodes: 1, nodes: ['m3-1.saclay.iot-lab.info'],
    start_date: '2026-11-12T12:00:00Z', stop_date: '1970-01-01T00:00:00Z', submission_date: '2026-11-12T09:30:00Z', submitted_duration: 60},
]

function flush () {
  return new Promise(resolve => setTimeout(resolve))
}

async function mountGantt (window = {start: -6 * HOUR, stop: 18 * HOUR}) {
  const $notify = vi.fn()
  const wrapper = shallowMount(Gantt, {
    localVue,
    propsData: {nodes: NODES, gantt_relative_window: window, timezone: 'UTC'},
    mocks: {$notify},
    stubs: {RouterLink: RouterLinkStub},
  })
  await flush()
  return {wrapper, vm: wrapper.vm, $notify}
}

beforeEach(() => {
  vi.useFakeTimers({toFake: ['Date']})
  vi.setSystemTime(NOW)
  iotlab.getDrawganttNodes.mockResolvedValue(STATES)
  iotlab.getDrawganttExperiments.mockResolvedValue(EXPERIMENTS)
  Object.assign(auth, {isAdmin: false, username: 'alice'})
})

afterEach(() => {
  vi.useRealTimers()
  vi.clearAllMocks()
})

describe('Gantt.vue', () => {
  it('sets the moment global and loads the window around now', async () => {
    const {vm} = await mountGantt()
    expect(window.moment).toBeDefined()
    const [start, stop] = iotlab.getDrawganttNodes.mock.calls[0]
    expect(start.toISOString()).toEqual('2026-11-12T04:00:00.000Z')
    expect(stop.toISOString()).toEqual('2026-11-13T04:00:00.000Z')
    expect(iotlab.getDrawganttExperiments).toHaveBeenCalledWith(start, stop)
    expect(vm.loaded).toBe(true)
  })

  it('places the states and the experiments of the nodes', async () => {
    const {vm} = await mountGantt()
    const [m31, m32] = vm.nodesExperimentsStates
    expect(m31.label).toEqual('m3-1.saclay')
    expect(m31.experiments.map(exp => [exp.id, exp.reachable])).toEqual([[123, true], [124, false]])
    expect(m31.experiments[0].info).toContain('Name:&nbsp;riot')
    // an experiment without stop date lasts its submitted duration from the window start
    expect(m31.experiments[1].stop).toEqual(vm.gantt_start_date + 60 * 60)
    expect(m32.states).toHaveLength(1)
    expect(m32.states[0]).toMatchObject({state: 'Suspected', open_ended: true, stop: vm.gantt_stop_date})
    expect(m32.states[0].info).toEqual('<b>Suspected</b><br>Since: 2026-11-12 08:00')
  })

  it('computes the rulers and the positions', async () => {
    const {vm} = await mountGantt()
    // 24 hours in 6 steps: the next ruler step is 6 hours
    expect(vm.ruler_step).toEqual(6 * HOUR)
    expect(vm.secondary_ruler_step).toEqual(1.5 * HOUR)
    expect(vm.rulerValues.map(vm.hmsdate)).toEqual(['06:00', '12:00', '18:00', '00:00'])
    expect(vm.ymddate(vm.rulerValues[3])).toEqual('2026-11-13')
    expect(vm.secondaryRulerValues).toHaveLength(16)
    expect(vm.date2pc(vm.gantt_start_date - 1)).toEqual(0)
    expect(vm.date2pc(vm.gantt_stop_date + 1)).toEqual(100)
    expect(vm.date2pc(vm.gantt_now)).toEqual(25)
    expect(vm.relativedate2pc(-7 * HOUR)).toEqual(0)
    expect(vm.relativedate2pc(19 * HOUR)).toEqual(100)
    expect(vm.relativedate2pc(6 * HOUR)).toEqual(50)
    const experiment = vm.nodesExperimentsStates[0].experiments[0]
    const style = vm.experimentStyle(experiment)
    expect(parseFloat(style.left)).toBeCloseTo(100 * 5 / 24)
    expect(parseFloat(style.width)).toBeCloseTo(100 * 2 / 24)
    expect(vm.experiment2int({id: 1})).toEqual(222)
    expect(parseFloat(vm.nodeStateStyle(vm.nodesExperimentsStates[1].states[0]).left)).toBeCloseTo(100 * 4 / 24)
  })

  it('selects a window with the mouse to zoom', async () => {
    const {wrapper, vm} = await mountGantt()
    const target = {getBoundingClientRect: () => ({left: 100, width: 400})}
    vm.mousedown({currentTarget: target, clientX: 200})
    vm.mousemove({currentTarget: target, clientX: 300})
    expect([vm.window_start, vm.window_stop]).toEqual([0, 6 * HOUR])
    vm.mouseup({currentTarget: target, clientX: 400})
    expect(wrapper.emitted('set_zoom')[0][0]).toEqual({start: 0, stop: 12 * HOUR})
    vm.mouseleave()
    vm.mousemove({currentTarget: target, clientX: 500})
    expect(vm.window_stop).toEqual(6 * HOUR)
    vm.clear_zoom()
    expect([vm.window_start, vm.window_stop]).toEqual([undefined, undefined])
  })

  it('loads again when the window changes', async () => {
    const {wrapper} = await mountGantt()
    await wrapper.setProps({gantt_relative_window: {start: 0, stop: 6 * HOUR}})
    await flush()
    const [start, stop] = iotlab.getDrawganttNodes.mock.calls[1]
    expect([start.toISOString(), stop.toISOString()]).toEqual(['2026-11-12T10:00:00.000Z', '2026-11-12T16:00:00.000Z'])
    wrapper.vm.refresh()
    expect(iotlab.getDrawganttNodes).toHaveBeenCalledTimes(3)
  })

  it('shows the errors of the requests', async () => {
    iotlab.getDrawganttNodes.mockRejectedValue({response: {data: {}}})
    const {$notify} = await mountGantt()
    expect($notify).toHaveBeenCalledWith({text: 'Failed to fetch drawgantt nodes', type: 'error'})
  })
})
