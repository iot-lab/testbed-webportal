import { shallowMount, createLocalVue, RouterLinkStub } from '@vue/test-utils'
import ExperimentList from '@/components/ExperimentList'
import { iotlab } from '@/rest'
import { auth } from '@/auth'
import '@/filters'

vi.mock('@/rest')

const localVue = createLocalVue()

const RUNNING = {id: 13, user: 'alice', name: 'long_name_here', nb_nodes: 3, state: 'Running', submitted_duration: 60, effective_duration: 15,
  start_date: '2026-11-12T09:45:00Z', scheduled_date: '1970-01-01T00:00:00Z', submission_date: '2026-11-12T09:44:00Z'}
const WAITING = {id: 14, user: 'bob', name: 'night', nb_nodes: 10, state: 'Waiting', submitted_duration: 120, effective_duration: 0,
  start_date: '1970-01-01T00:00:00Z', scheduled_date: '2026-11-12T22:00:00Z', submission_date: '2026-11-12T09:00:00Z'}
const DONE = {id: 12, user: 'alice', name: 'done', nb_nodes: 2, state: 'Terminated', submitted_duration: 20, effective_duration: 20,
  start_date: '2026-11-11T09:00:00Z', scheduled_date: '1970-01-01T00:00:00Z', submission_date: '2026-11-11T08:59:00Z'}

function flush () {
  return new Promise(resolve => setTimeout(resolve))
}

let wrapper

async function mountList (propsData) {
  const $notify = vi.fn()
  wrapper = shallowMount(ExperimentList, {localVue, propsData, mocks: {$notify}, stubs: {RouterLink: RouterLinkStub}})
  await flush()
  return {vm: wrapper.vm, $notify}
}

beforeEach(() => {
  auth.username = 'alice'
  iotlab.getAllExperiments.mockResolvedValue([WAITING, RUNNING])
  iotlab.stopExperiment.mockResolvedValue({})
  iotlab.reloadExperiment.mockResolvedValue({id: 15})
  vi.stubGlobal('confirm', vi.fn(() => true))
})

afterEach(() => {
  wrapper.destroy()
  vi.clearAllMocks()
  vi.useRealTimers()
})

describe('ExperimentList.vue', () => {
  it('loads the scheduled experiments, the newest first', async () => {
    const {vm} = await mountList({state: 'all_scheduled', user: '@self', total: 30, show: 20, title: 'Scheduled'})
    const query = iotlab.getAllExperiments.mock.calls[0][0]
    expect(query).toMatchObject({user: '@self', offset: 10, limit: 20})
    expect(query.state.split(',')).toContain('Waiting')
    expect(vm.experiments.map(exp => exp.id)).toEqual([14, 13])
    expect(wrapper.find('h4').text()).toEqual('Scheduled')
    expect(wrapper.emitted('loaded')).toHaveLength(1)
    expect(vm.hasPolling).toBe(true)
  })

  it('formats the experiments', async () => {
    const {vm} = await mountList({state: 'all_terminated', total: 3})
    expect(vm.hasPolling).toBe(false)
    expect(vm.allowBreak('long_name_here')).toEqual('long_<wbr>name_<wbr>here')
    expect(vm.showProgress(RUNNING)).toBe(true)
    expect(vm.experimentProgress(RUNNING)).toEqual(25)
    expect(vm.experimentProgress(DONE)).toEqual(0)
    expect(vm.showEnding(RUNNING)).toMatch(/^ending /)
    expect(vm.showRemaining(RUNNING)).toMatch(/^remaining /)
    expect(vm.showEnding(WAITING)).toBe(undefined)
    expect(vm.expDate(WAITING)).toEqual('2026-11-12T22:00:00Z')
    expect(vm.expDate(RUNNING)).toEqual('2026-11-12T09:45:00Z')
    expect([vm.expDuration(RUNNING), vm.expDuration(WAITING)]).toEqual([15, 120])
  })

  it('sorts the experiments', async () => {
    iotlab.getAllExperiments.mockResolvedValue([WAITING, RUNNING, DONE])
    const {vm} = await mountList({state: 'all_terminated', total: 3})
    vm.sortBy(exp => exp.user)
    expect(vm.experiments.map(exp => exp.id)).toEqual([14, 13, 12])
    vm.sortBy(exp => exp.nb_nodes)
    expect(vm.experiments.map(exp => exp.id)).toEqual([14, 13, 12])
    vm.sortBy(exp => exp.id)
    expect(vm.experiments.map(exp => exp.id)).toEqual([14, 13, 12])
    vm.sortBy(exp => exp.state)
    expect(vm.experiments.map(exp => exp.id)).toEqual([14, 12, 13])
  })

  it('loads more experiments, and reports the errors', async () => {
    const {vm, $notify} = await mountList({state: 'Terminated', total: 3, show: 1})
    iotlab.getAllExperiments.mockResolvedValue([DONE])
    await vm.loadMore(1)
    expect(vm.experiments.map(exp => exp.id)).toEqual([14, 13, 12])
    iotlab.getAllExperiments.mockRejectedValue(new Error('down'))
    await vm.loadMore(1)
    expect($notify).toHaveBeenCalledWith({text: 'Failed to fetch experiments', type: 'error'})
  })

  it('refreshes, tells when experiments end and when the refresh fails', async () => {
    const {vm, $notify} = await mountList({state: 'all_scheduled', total: 2})
    iotlab.getAllExperiments.mockResolvedValue([WAITING])
    await vm.refresh()
    expect(wrapper.emitted('completed')).toHaveLength(1)
    iotlab.getAllExperiments.mockRejectedValue(new Error('down'))
    await vm.refresh()
    expect($notify).toHaveBeenCalledWith(expect.objectContaining({group: 'alt', duration: -1}))
    vm.enablePolling()
  })

  it('refreshes every 5 s while the window has the focus', async () => {
    vi.useFakeTimers({toFake: ['setInterval', 'clearInterval']})
    const {vm, $notify} = await mountList({state: 'all_scheduled', total: 2})
    vi.advanceTimersByTime(5000)
    expect(iotlab.getAllExperiments).toHaveBeenCalledTimes(2)
    window.dispatchEvent(new Event('blur'))
    expect($notify).toHaveBeenCalledWith({text: 'Dashboard refresh paused', type: 'info', duration: -1, group: 'alt'})
    vi.advanceTimersByTime(5000)
    expect(iotlab.getAllExperiments).toHaveBeenCalledTimes(2)
    window.dispatchEvent(new Event('focus'))
    vi.advanceTimersByTime(5000)
    expect(iotlab.getAllExperiments).toHaveBeenCalledTimes(3)
    await flush()
    await wrapper.setProps({total: 3})
    expect(iotlab.getAllExperiments.mock.calls[3][0]).toMatchObject({limit: 501})
    expect(vm.hasPolling).toBe(true)
  })

  it('stops, starts again and reloads the experiments', async () => {
    const {vm, $notify} = await mountList({state: 'all_scheduled', total: 2})
    confirm.mockReturnValueOnce(false)
    await vm.stopExperiment(RUNNING)
    expect(iotlab.stopExperiment).not.toHaveBeenCalled()
    await vm.stopExperiment(RUNNING)
    expect($notify).toHaveBeenLastCalledWith({text: 'Experiment 13 stopping', type: 'success'})

    await vm.startExperiment(WAITING)
    expect(iotlab.stopExperiment).toHaveBeenLastCalledWith(14)
    expect(iotlab.reloadExperiment).toHaveBeenCalledWith(14)
    expect(wrapper.emitted('started')).toHaveLength(1)

    iotlab.stopExperiment.mockRejectedValue({response: {data: {message: 'Not allowed'}}})
    await vm.stopExperiment(RUNNING, true)
    expect($notify).toHaveBeenLastCalledWith({text: 'Not allowed', type: 'error'})
    iotlab.reloadExperiment.mockRejectedValue({response: {data: {}}})
    await vm.reloadExperiment(DONE)
    expect($notify).toHaveBeenLastCalledWith({text: 'Failed to reload experiment', type: 'error'})
  })
})
