import { shallowMount } from '@vue/test-utils'
import Drawgantt from '@/components/Drawgantt'

const DAY = 24 * 3600
const HOUR = 3600

function mountDrawgantt () {
  const $notify = vi.fn()
  const gantt = {refresh: vi.fn(), clear_zoom: vi.fn()}
  const wrapper = shallowMount(Drawgantt, {propsData: {nodes: []}, mocks: {$notify}})
  // the methods of the chart, a stub here
  wrapper.vm.$refs.gantt = gantt
  return {wrapper, vm: wrapper.vm, $notify, gantt}
}

describe('Drawgantt.vue', () => {
  it('gives the chart a window of one day around now', () => {
    const {wrapper, vm} = mountDrawgantt()
    expect(vm.relative_window).toEqual({start: -DAY, stop: DAY})
    expect(wrapper.findComponent({name: 'Gantt'}).props('gantt_relative_window')).toEqual({start: -DAY, stop: DAY})
    expect(vm.tzNames.slice(0, 2)).toEqual(['UTC', vm.tzUser])
    expect(vm.tzNames).toContain('Europe/Paris')
  })

  it('moves and resizes the window', () => {
    const {vm} = mountDrawgantt()
    vm.shift(HOUR)
    expect(vm.relative_window).toEqual({start: -DAY + HOUR, stop: DAY + HOUR})
    vm.reset()
    vm.next()
    expect(vm.relative_window).toEqual({start: DAY, stop: 3 * DAY})
    vm.reset()
    vm.prev()
    expect(vm.relative_window).toEqual({start: -3 * DAY, stop: -DAY})
    vm.reset()
    vm.zoomin()
    expect(vm.relative_window).toEqual({start: -DAY / 2, stop: DAY / 2})
    vm.zoomout()
    expect(vm.relative_window).toEqual({start: -DAY, stop: DAY})
  })

  it('refuses a window of more than 2 months', () => {
    const {vm, $notify} = mountDrawgantt()
    for (let i = 0; i < 5; i++) {
      vm.zoomout()
    }
    expect(vm.relative_window).toEqual({start: -32 * DAY, stop: 32 * DAY})
    vm.zoomout()
    expect($notify).toHaveBeenCalledWith({text: 'Can\'t zoom out more than 2 months', type: 'error'})
    expect(vm.relative_window).toEqual({start: -32 * DAY, stop: 32 * DAY})
  })

  it('zooms on the window selected in the chart', () => {
    const {wrapper, vm, gantt} = mountDrawgantt()
    expect(vm.cant_zoom).toBe(true)
    vm.zoom()
    expect(gantt.clear_zoom).not.toHaveBeenCalled()
    wrapper.findComponent({name: 'Gantt'}).vm.$emit('set_zoom', {start: 0, stop: 6 * HOUR})
    expect(vm.cant_zoom).toBe(false)
    vm.zoom()
    expect(vm.relative_window).toEqual({start: 0, stop: 6 * HOUR})
    expect(gantt.clear_zoom).toHaveBeenCalled()
    expect(vm.cant_zoom).toBe(true)
  })

  it('refreshes the chart and reports the errors', () => {
    vi.useFakeTimers()
    const {vm, $notify, gantt} = mountDrawgantt()
    vm.refresh()
    expect(gantt.refresh).toHaveBeenCalled()
    vm.errorHandler('nodes', {response: {data: {}}})
    expect($notify).toHaveBeenCalledWith({text: 'Failed to fetch nodes', type: 'error'})
    const callback = vi.fn()
    vm.sleep(100, callback)
    vi.advanceTimersByTime(100)
    expect(callback).toHaveBeenCalled()
    vi.useRealTimers()
  })
})
