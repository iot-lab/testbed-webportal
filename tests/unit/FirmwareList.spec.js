import { shallowMount, createLocalVue, RouterLinkStub } from '@vue/test-utils'
import FirmwareList from '@/components/FirmwareList'
import { iotlab } from '@/rest'

vi.mock('@/rest')

const localVue = createLocalVue()
localVue.directive('tooltip', {})

const FIRMWARES = [
  {name: 'blink', archi: 'm3', os: 'riot', type: 'userdefined'},
  {name: 'blink_nrf', archi: 'nrf52dk', os: 'riot', type: 'userdefined'},
  {name: 'tutorial_m3', archi: 'm3', os: 'contiki', type: 'predefined'},
]

async function mountList (propsData = {}) {
  iotlab.getFirmwares.mockResolvedValue(FIRMWARES.map(firmware => ({...firmware})))
  const wrapper = shallowMount(FirmwareList, {localVue, propsData, stubs: {RouterLink: RouterLinkStub}})
  await new Promise(resolve => setTimeout(resolve))
  return wrapper
}

function names (wrapper) {
  return wrapper.findAll('tbody tr td:first-child').wrappers.map(cell => cell.text())
}

describe('FirmwareList.vue', () => {
  it('lists the firmwares of the user', async () => {
    const wrapper = await mountList()
    expect(names(wrapper)).toEqual(['blink', 'blink_nrf'])
  })

  it('lists the firmwares of one or several archis', async () => {
    expect(names(await mountList({archi: 'm3'}))).toEqual(['blink'])
    expect(names(await mountList({archi: ['m3', 'nrf52dk']}))).toEqual(['blink', 'blink_nrf'])
  })

  it('lists the presets', async () => {
    const wrapper = await mountList()
    await wrapper.findAll('a.nav-link').at(1).trigger('click')
    expect(names(wrapper)).toEqual(['tutorial_m3'])
  })
})
