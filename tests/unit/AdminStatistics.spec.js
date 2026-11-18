import { mount, createLocalVue } from '@vue/test-utils'
import VueRouter from 'vue-router'
import AdminStatistics from '@/views/AdminStatistics'
import { iotlab } from '@/rest'
import { usageSummary } from '../fixtures/usageSummary.mjs'

vi.mock('@/rest')
// no canvas in jsdom: the charts are drawn by a mock of Chart.js
vi.mock('chart.js', () => {
  class Chart {
    constructor (canvas, config) {
      this.config = config
      this.data = config.data
      this.options = config.options
    }
    update () {}
    destroy () {}
    toBase64Image () {
      return 'data:image/png;base64,AAAA'
    }
  }
  Chart.register = vi.fn()
  return {Chart, registerables: []}
})

const localVue = createLocalVue()
localVue.use(VueRouter)
localVue.directive('tooltip', {})

async function open (query = {}) {
  const router = new VueRouter()
  router.replace({path: '/statistics', query})
  const wrapper = mount(AdminStatistics, {localVue, router, mocks: {$notify: vi.fn()}})
  await flushPromises()
  return wrapper
}

function flushPromises () {
  return new Promise(resolve => setTimeout(resolve))
}

beforeAll(() => {
  window.matchMedia = vi.fn(() => ({matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn()}))
})

describe('AdminStatistics.vue', () => {

  beforeEach(() => {
    iotlab.getStatisticsSummary = vi.fn().mockResolvedValue(usageSummary())
    iotlab.updateStatisticsSummary = vi.fn().mockResolvedValue()
  })

  it('shows the totals, the controls and the six charts', async () => {
    const wrapper = await open()
    expect(wrapper.text()).toContain('Experiments up to 31 October 2026')
    expect(wrapper.text()).toContain('16,000 experiments')
    expect(wrapper.findAll('.card-header h5').wrappers.map(h => h.text())).toEqual([
      'Users per year', 'Experiments per month', 'Usage rate per month', 'Nodes per experiment',
      'Usage per hour of the day', 'Users per continent', 'Users per country',
    ])
    // all nodes, M3 and A8 checked at first
    const checked = wrapper.findAll('input[type=checkbox]').wrappers.filter(box => box.element.checked)
    expect(checked.map(box => box.element.value)).toEqual(['all', 'm3', 'a8'])
  })

  it('reads the window from the query and sums the experiments in it', async () => {
    const wrapper = await open({from: '2025-01', to: '2025-03'})
    expect(wrapper.vm.window).toEqual({from: '2025-01', to: '2025-03'})
    expect(wrapper.text()).toContain('4,560 experiments in the window')
    expect(wrapper.vm.experimentsData.labels).toEqual(['2025-01', '2025-02', '2025-03'])
  })

  it('keeps the window in the query of the page', async () => {
    const wrapper = await open()
    wrapper.vm.setWindow({from: '2026-01', to: '2026-06'})
    await flushPromises()
    expect(wrapper.vm.$route.query).toEqual({from: '2026-01', to: '2026-06'})
    expect(wrapper.vm.usageData.labels).toHaveLength(6)
  })

  it('draws a series per checked board type', async () => {
    const wrapper = await open()
    wrapper.setData({selected: ['m3', 'dwm1001']})
    await wrapper.vm.$nextTick()
    expect(wrapper.vm.usageData.datasets.map(d => d.label)).toEqual(['m3', 'dwm1001'])
    expect(wrapper.vm.nodesData.datasets.map(d => d.label)).toEqual(['m3', 'dwm1001'])
    expect(wrapper.vm.hourlyData.datasets.map(d => d.label)).toEqual(['m3', 'dwm1001'])
    // the users of the board types beside the stacked bars of all the users
    expect(wrapper.vm.usersData.datasets.map(d => d.label)).toEqual(['other users', 'RIOT lab exercises', 'm3 users', 'dwm1001 users'])
  })

  it('tells the usage rate, the mean nodes in use and the peak in the tooltip', async () => {
    const wrapper = await open({from: '2026-10', to: '2026-10'})
    const m3 = wrapper.vm.usageData.datasets.find(d => d.archi === 'm3')
    const text = wrapper.vm.usageOptions.plugins.tooltip.callbacks.label({dataset: m3, dataIndex: 0})
    expect(text).toBe('m3: 6.30 %, 12.6 nodes in use on average, peak 53 of 200')
  })

  it('tells the count and the share of the experiments in the tooltip', async () => {
    const wrapper = await open()
    const m3 = wrapper.vm.nodesData.datasets.find(d => d.label === 'm3')
    const text = wrapper.vm.nodesOptions.plugins.tooltip.callbacks.label({dataset: m3, dataIndex: 0, parsed: {y: m3.data[0]}})
    expect(text).toBe('m3: 23.4 % (75 of 320 experiments)')
  })

  it('downloads a chart as PNG and its data as CSV', async () => {
    const wrapper = await open({from: '2026-09', to: '2026-10'})
    const clicks = []
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function () {
      clicks.push(this.getAttribute('download'))
    })
    const usage = wrapper.findAll('.card').wrappers.find(card => card.find('h5').exists() && card.find('h5').text() === 'Usage rate per month')
    const [png, csv] = usage.findAll('.card-header button').wrappers
    await png.trigger('click')
    await csv.trigger('click')
    expect(clicks).toEqual([
      'usage-rate_all-m3-a8_2026-09-to-2026-10_data-2026-10-31.png',
      'usage-rate_all-m3-a8_2026-09-to-2026-10_data-2026-10-31.csv',
    ])
  })

  it('offers to build the summary when it does not exist yet', async () => {
    iotlab.getStatisticsSummary = vi.fn()
      .mockRejectedValueOnce({response: {status: 404}})
      .mockResolvedValue(usageSummary())
    const wrapper = await open()
    expect(wrapper.text()).toContain('have not been built yet')
    await wrapper.find('.alert button').trigger('click')
    await flushPromises()
    expect(iotlab.updateStatisticsSummary).toHaveBeenCalled()
    expect(wrapper.text()).toContain('Experiments up to 31 October 2026')
  })

  it('tells when the summary can not be loaded', async () => {
    iotlab.getStatisticsSummary = vi.fn().mockRejectedValue(new Error('network'))
    const wrapper = await open()
    expect(wrapper.text()).toContain('could not be loaded')
  })

})
