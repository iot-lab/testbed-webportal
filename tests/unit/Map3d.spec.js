import { shallowMount, createLocalVue } from '@vue/test-utils'
import VueRouter from 'vue-router'
import Map3d from '@/components/Map3d'
import { map3d } from '@/assets/map3d/map3d'
import RadioLinksBar from '@/components/RadioLinksBar'
import { iotlab } from '@/rest'
import { IEEE802154, NODE_ANSWER, NOT_MEASURED_ANSWER, SET_ANSWER, neighbors } from './radio.fixtures'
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

describe('Map3d.vue radio links', () => {
  const NODES = [1, 2, 3, 4].map(id => ({site: 'saclay', network_address: `m3-${id}.saclay.iot-lab.info`, archi: 'm3:at86rf231', state: 'Alive'}))
  const [M3_1, M3_2, M3_3, M3_4] = NODES.map(node => node.network_address)
  const CONFIG = {radio: 'ieee802154', channel: 26, power: 3, metric: 'prr', threshold: null, direction: 'worse'}
  // colors of a PRR of 60 % and 70 %, between the steps #b2a5ed and #cbc2f7
  const PRR_60 = '#bcb1f1'
  const PRR_70 = '#c6bcf5'
  // the hint when the mouse is on no node and there are too many links to draw
  const HINT = 'Links of the node under the mouse, or between the selected nodes'
  let hover, setLines, stored

  beforeEach(() => {
    vi.useFakeTimers()
    // the browser storage (a mock in tests/unit/setup.js): the viewer turned
    // the links on before (off by default, see below)
    stored = {radioLinksShown: 'true'}
    localStorage.getItem.mockImplementation(key => stored[key] ?? null)
    localStorage.setItem.mockImplementation((key, value) => {
      stored[key] = value
    })
    vi.spyOn(map3d, 'setHoverCallback').mockImplementation(func => {
      hover = func
    })
    // the WebGL scene: the lines asked are its input
    setLines = vi.spyOn(map3d, 'setLines').mockImplementation(() => {})
    iotlab.getRadio.mockReset().mockResolvedValue([IEEE802154])
    // 6000 links: too many to draw them all
    iotlab.getRadioNeighbors.mockReset().mockResolvedValue(neighbors([3000, 3000]))
    iotlab.getRadioLinks.mockReset().mockImplementation(async (site, radio, params) => {
      if (params.node) {
        return params.node === 'm3-1' ? NODE_ANSWER : NOT_MEASURED_ANSWER
      }
      return SET_ANSWER
    })
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    localStorage.getItem.mockReset()
    localStorage.setItem.mockReset()
  })

  // the map of the saclay nodes, its radio measures read
  async function siteMap (props = {}) {
    const wrapper = shallowMount(Map3d, {localVue, router, propsData: {shows: false, ...props}})
    await wrapper.setProps({nodes: NODES})
    await vi.runAllTimersAsync()
    return wrapper
  }

  // puts the mouse on a node, or on no node, and lets it rest there
  async function rest (node) {
    hover(node)
    await vi.runAllTimersAsync()
  }

  function nodeRequests () {
    return iotlab.getRadioLinks.mock.calls.filter(([, , params]) => params.node)
  }

  it('shows the selectors of the links of a site with radio measures', async () => {
    const wrapper = await siteMap()
    expect(iotlab.getRadio).toHaveBeenCalledWith('saclay')
    expect(wrapper.findComponent(RadioLinksBar).props()).toEqual({summaries: [IEEE802154], value: CONFIG, shown: true, folded: false})
  })

  it('draws no link and reads none until the viewer turns the links on, and keeps the choice', async () => {
    stored = {}
    const wrapper = await siteMap()
    const bar = wrapper.findComponent(RadioLinksBar)
    expect(bar.props()).toMatchObject({shown: false})
    await rest(NODES[0])
    expect(iotlab.getRadioLinks).not.toHaveBeenCalled()
    expect(iotlab.getRadioNeighbors).not.toHaveBeenCalled()
    expect(setLines).toHaveBeenLastCalledWith([], null)
    expect(wrapper.find('#linksInfo').exists()).toBe(false)

    bar.vm.$emit('shown', true)
    await vi.runAllTimersAsync()
    expect(stored.radioLinksShown).toBe('true')
    expect(setLines).toHaveBeenLastCalledWith([{from: M3_1, to: M3_2, color: PRR_60}], M3_1)

    bar.vm.$emit('shown', false)
    await vi.runAllTimersAsync()
    expect(stored.radioLinksShown).toBe('false')
    expect(setLines).toHaveBeenLastCalledWith([], null)
    expect(wrapper.find('#linksInfo').exists()).toBe(false)
  })

  it('folds the settings on a phone, the links still drawn', async () => {
    // jsdom has no matchMedia: a phone width
    window.matchMedia = query => ({matches: query.includes('max-width'), media: query})
    let wrapper
    try {
      wrapper = await siteMap()
    } finally {
      delete window.matchMedia
    }
    const bar = wrapper.findComponent(RadioLinksBar)
    expect(bar.props()).toMatchObject({shown: true, folded: true})
    bar.vm.$emit('folded', false)
    await wrapper.vm.$nextTick()
    expect(bar.props()).toMatchObject({shown: true, folded: false})
  })

  it('shows no selectors for a site without radio measures, or an API without the radio routes', async () => {
    iotlab.getRadio.mockResolvedValue([])
    expect((await siteMap()).findComponent(RadioLinksBar).exists()).toBe(false)
    iotlab.getRadio.mockRejectedValue(new Error('Request failed with status code 404'))
    const wrapper = await siteMap()
    expect(wrapper.findComponent(RadioLinksBar).exists()).toBe(false)
    expect(iotlab.getRadioLinks).not.toHaveBeenCalled()
  })

  it('draws the links of the node under the mouse once it rests on it', async () => {
    const wrapper = await siteMap()
    hover(NODES[1])
    await vi.advanceTimersByTimeAsync(100)
    await rest(NODES[0])
    expect(nodeRequests()).toEqual([['saclay', 'ieee802154', {channel: 26, power: 3, node: 'm3-1'}]])
    expect(setLines).toHaveBeenLastCalledWith([{from: M3_1, to: M3_2, color: PRR_60}], M3_1)
    expect(wrapper.find('#linksInfo').text()).toBe('1 link')
  })

  it('reads the links of a node once', async () => {
    await siteMap()
    await rest(NODES[0])
    await rest(null)
    await rest(NODES[0])
    expect(nodeRequests().length).toBe(1)
  })

  it('tells that a node has no measure in the configuration', async () => {
    const wrapper = await siteMap()
    await rest(NODES[3])
    expect(setLines).toHaveBeenLastCalledWith([], M3_4)
    expect(wrapper.find('#linksInfo').text()).toBe('Not measured on channel 26 at 3 dBm: its links are unknown')
  })

  it('applies the threshold and the direction to the links of a node it has read', async () => {
    const wrapper = await siteMap()
    await rest(NODES[0])
    wrapper.findComponent(RadioLinksBar).vm.$emit('input', {...CONFIG, threshold: 0.9, direction: 'from'})
    await vi.runAllTimersAsync()
    expect(nodeRequests().length).toBe(1)
    expect(setLines).toHaveBeenLastCalledWith([{from: M3_1, to: M3_2, color: '#dbd4fc'}], M3_1)
    expect(wrapper.find('#linksInfo').text()).toBe('1 link, PRR at least 90 %')
  })

  it('reads the links of the node again in another configuration', async () => {
    const wrapper = await siteMap()
    await rest(NODES[0])
    wrapper.findComponent(RadioLinksBar).vm.$emit('input', {...CONFIG, channel: 11})
    await vi.runAllTimersAsync()
    expect(nodeRequests()).toEqual([
      ['saclay', 'ieee802154', {channel: 26, power: 3, node: 'm3-1'}],
      ['saclay', 'ieee802154', {channel: 11, power: 3, node: 'm3-1'}],
    ])
  })

  it('draws the links between the selected nodes when the mouse is on no node', async () => {
    const wrapper = await siteMap({value: NODES.slice(0, 3)})
    expect(iotlab.getRadioLinks).toHaveBeenLastCalledWith('saclay', 'ieee802154', {channel: 26, power: 3, nodes: 'm3-1,m3-2,m3-3'})
    const selection = [{from: M3_1, to: M3_2, color: PRR_60}, {from: M3_2, to: M3_3, color: PRR_70}]
    expect(setLines).toHaveBeenLastCalledWith(selection, null)
    expect(wrapper.find('#linksInfo').text()).toBe('2 links between the 3 selected nodes')

    await rest(NODES[0])
    expect(setLines).toHaveBeenLastCalledWith([{from: M3_1, to: M3_2, color: PRR_60}], M3_1)
    await rest(null)
    expect(setLines).toHaveBeenLastCalledWith(selection, null)
  })

  it('draws all the links of the site when they are few', async () => {
    iotlab.getRadioNeighbors.mockResolvedValue(neighbors([2, 2, 1]))
    const wrapper = await siteMap()
    expect(iotlab.getRadioNeighbors).toHaveBeenLastCalledWith('saclay', 'ieee802154', {channel: 26, power: 3})
    expect(iotlab.getRadioLinks).toHaveBeenLastCalledWith('saclay', 'ieee802154', {channel: 26, power: 3})
    expect(setLines).toHaveBeenLastCalledWith([{from: M3_1, to: M3_2, color: PRR_60}, {from: M3_2, to: M3_3, color: PRR_70}], null)
    expect(wrapper.find('#linksInfo').text()).toBe('2 links of the site')
  })

  it('draws no link of the site when they are too many', async () => {
    const wrapper = await siteMap()
    expect(iotlab.getRadioLinks).not.toHaveBeenCalled()
    expect(setLines).toHaveBeenLastCalledWith([], null)
    expect(wrapper.find('#linksInfo').text()).toBe(HINT)
  })

  it('tells that the links could not be read, and asks for them again', async () => {
    iotlab.getRadioLinks.mockRejectedValueOnce(new Error('Network Error'))
    const wrapper = await siteMap()
    await rest(NODES[0])
    expect(setLines).toHaveBeenLastCalledWith([], null)
    expect(wrapper.find('#linksInfo').text()).toBe('The links could not be read')
    await rest(null)
    await rest(NODES[0])
    expect(nodeRequests().length).toBe(2)
    expect(setLines).toHaveBeenLastCalledWith([{from: M3_1, to: M3_2, color: PRR_60}], M3_1)
  })

  it('draws no link between selected nodes whose links the API cut', async () => {
    iotlab.getRadioLinks.mockResolvedValue({...SET_ANSWER, truncated: true})
    const wrapper = await siteMap({value: NODES.slice(0, 3)})
    expect(setLines).toHaveBeenLastCalledWith([], null)
    expect(wrapper.find('#linksInfo').text()).toBe('Too many links between the selected nodes: choose a threshold')
  })

  it('asks for the links between 300 selected nodes at most', async () => {
    const selection = Array.from({length: 301}, (_, i) => ({site: 'saclay', network_address: `m3-${i + 1}.saclay.iot-lab.info`}))
    const wrapper = await siteMap({value: selection})
    expect(iotlab.getRadioLinks).not.toHaveBeenCalled()
    expect(wrapper.find('#linksInfo').text()).toBe('Links between 300 selected nodes at most')
  })

  it('draws nothing of a node the mouse has left before its links arrived', async () => {
    let answer
    iotlab.getRadioLinks.mockImplementation(() => new Promise(resolve => {
      answer = resolve
    }))
    const wrapper = await siteMap()
    await rest(NODES[0])
    await rest(null)
    answer(NODE_ANSWER)
    await vi.runAllTimersAsync()
    expect(setLines).toHaveBeenLastCalledWith([], null)
    expect(wrapper.find('#linksInfo').text()).toBe(HINT)
  })
})
