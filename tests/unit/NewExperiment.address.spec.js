// The nodes given in the address of the new experiment form
import { shallowMount, createLocalVue } from '@vue/test-utils'
import VueRouter from 'vue-router'
import 'bootstrap'
import '@/filters'
import NewExperiment from '@/views/NewExperiment'
import { iotlab } from '@/rest'

vi.mock('@/rest')

function node (archi, site, id, state = 'Alive') {
  return {archi, site, state, network_address: `${archi.split(':')[0]}-${id}.${site}.iot-lab.info`}
}

const NODES = [
  ...[1, 2, 3, 4].map(id => node('m3:at86rf231', 'grenoble', id, id === 4 ? 'Busy' : 'Alive')),
  node('a8:at86rf231', 'grenoble', 1),
  node('st-lrwan1:sx1276', 'saclay', 2, 'Suspected'),
]

describe('NewExperiment.vue, nodes of the address', () => {
  let wrapper
  let notify

  async function mountForm (query) {
    iotlab.getSites = vi.fn().mockResolvedValue([{site: 'grenoble'}, {site: 'saclay'}])
    iotlab.getNodes = vi.fn().mockResolvedValue(NODES)
    iotlab.getNodesIds = vi.fn().mockResolvedValue([])
    const localVue = createLocalVue()
    localVue.use(VueRouter)
    const router = new VueRouter({mode: 'abstract'})
    await router.push({path: '/experiment', query})
    notify = vi.fn()
    // in the document: the tabs of Bootstrap find their panes in it
    const root = document.body.appendChild(document.createElement('div'))
    wrapper = shallowMount(NewExperiment, {localVue, router, mocks: {$notify: notify}, attachTo: root})
    // the nodes are loaded, the ones of the address are added right after
    await vi.waitFor(() => expect(wrapper.vm.nodes).toHaveLength(NODES.length))
    await wrapper.vm.$nextTick()
  }

  const selected = () => wrapper.vm.selectedNodeGroups.map(group => group.nodes.map(n => n.network_address))
  const notified = () => notify.mock.calls.map(call => call[0].text)

  afterEach(() => {
    wrapper.destroy()
  })

  it('adds the nodes, in groups per board, on the tab of the nodes chosen by name', async () => {
    await mountForm({nodes: ['grenoble,m3,1-2', 'grenoble,a8,1']})

    expect(selected()).toEqual([
      ['m3-1.grenoble.iot-lab.info', 'm3-2.grenoble.iot-lab.info'],
      ['a8-1.grenoble.iot-lab.info'],
    ])
    expect(wrapper.vm.mode).toEqual('byname')
    expect(wrapper.vm.nodeCount).toEqual(3)
    expect(wrapper.vm.currentNodes).toEqual([])
    expect(wrapper.text()).toContain('3 nodes selected')
    expect(wrapper.find('#list-byname-list').classes()).toContain('active')
    expect(wrapper.find('#list-byprop-list').classes()).not.toContain('active')
    // the panes change at the end of the transition of Bootstrap
    await vi.waitFor(() => expect(wrapper.find('#list-byname').classes()).toContain('active'))
    expect(wrapper.find('#list-byprop').classes()).not.toContain('active')
    expect(notified()).toEqual([])
  })

  it('reads one entry, with a space for the + of the ids', async () => {
    await mountForm({nodes: 'grenoble,m3,1 3'})

    expect(selected()).toEqual([['m3-1.grenoble.iot-lab.info', 'm3-3.grenoble.iot-lab.info']])
    expect(notified()).toEqual([])
  })

  it('leaves the unknown nodes out and adds the ones that are not free, with a warning', async () => {
    await mountForm({nodes: ['grenoble,m3,3-6', 'saclay,st-lrwan1,2', 'lille,m3,1']})

    expect(selected()).toEqual([
      ['m3-3.grenoble.iot-lab.info', 'm3-4.grenoble.iot-lab.info'],
      ['st-lrwan1-2.saclay.iot-lab.info'],
    ])
    expect(notified()).toEqual([
      'Unknown nodes left out:<br>grenoble,m3,5-6<br>lille,m3,1',
      'Nodes added that are not available now:<br>Busy: grenoble,m3,4<br>Suspected: saclay,st-lrwan1,2',
    ])
    expect(notify.mock.calls.map(call => call[0].type)).toEqual(['warning', 'warning'])
  })

  it('keeps the form as it is when no node of the address is known', async () => {
    await mountForm({nodes: 'lille,m3,1-2'})

    expect(selected()).toEqual([])
    expect(wrapper.vm.mode).toEqual('byprop')
    expect(wrapper.find('#list-byprop-list').classes()).toContain('active')
    expect(notified()).toEqual(['Unknown nodes left out:<br>lille,m3,1-2'])
  })

  it('ignores what is not a list of nodes and never writes it in a notification', async () => {
    await mountForm({nodes: ['<img src=x onerror=alert(1)>', 'grenoble,m3,1']})

    expect(selected()).toEqual([['m3-1.grenoble.iot-lab.info']])
    expect(notified()).toEqual(['Nodes of the address ignored: expected site,board,ids (grenoble,m3,1-3+7)'])
  })

  it('changes nothing without nodes in the address', async () => {
    await mountForm({})

    expect(selected()).toEqual([])
    expect(wrapper.vm.mode).toEqual('byprop')
    expect(wrapper.vm.nodes).toHaveLength(NODES.length)
    expect(notified()).toEqual([])
  })
})
