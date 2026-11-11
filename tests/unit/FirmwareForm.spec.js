import { shallowMount, createLocalVue } from '@vue/test-utils'
import FirmwareForm from '@/components/FirmwareForm'
import { iotlab } from '@/rest'

vi.mock('@/rest')

const localVue = createLocalVue()
localVue.directive('validate', {})
const errors = {has: vi.fn(), first: vi.fn()}

const SITES = [
  {site: 'grenoble', archis: [{archi: 'm3:at86rf231'}, {archi: 'a8:at86rf231'}]},
  {site: 'saclay', archis: [{archi: 'm3:at86rf231'}, {archi: 'st-lrwan1:sx1276'}]},
]

function flush () {
  return new Promise(resolve => setTimeout(resolve))
}

async function mountForm (firmware = {}) {
  const $notify = vi.fn()
  const $router = {push: vi.fn()}
  const wrapper = shallowMount(FirmwareForm, {localVue, propsData: {firmware}, mocks: {$notify, $router, errors}, attachTo: document.body})
  await flush()
  return {wrapper, vm: wrapper.vm, $notify, $router}
}

// selects a file in the file input, read by a FileReader
async function selectFile (wrapper, name, content = 'firmware') {
  const input = wrapper.find('input[type=file]')
  Object.defineProperty(input.element, 'files', {value: [new File([content], name)], configurable: true})
  await input.trigger('change')
  await vi.waitFor(() => expect(wrapper.vm.firmwareFile.bin).toBeDefined())
}

let wrapper

afterEach(() => {
  wrapper.destroy()
  vi.clearAllMocks()
})

beforeEach(() => {
  iotlab.getSitesDetails.mockResolvedValue(SITES)
  iotlab.createFirmware.mockResolvedValue({})
  iotlab.updateFirmware.mockResolvedValue({})
})

describe('FirmwareForm.vue', () => {
  it('offers the archis of the sites and focuses the file of a new firmware', async () => {
    let vm
    ({wrapper, vm} = await mountForm())
    expect(vm.archis).toEqual(['a8', 'm3', 'st-lrwan1'])
    expect(document.activeElement).toBe(wrapper.find('input[type=file]').element)
  })

  it('reports the archis it cannot fetch', async () => {
    iotlab.getSitesDetails.mockRejectedValue({response: {data: {}}})
    let $notify
    ({wrapper, $notify} = await mountForm())
    expect($notify).toHaveBeenCalledWith({text: 'Failed to fetch archis', type: 'error'})
  })

  it('creates a firmware named after its file', async () => {
    let vm, $notify, $router
    ({wrapper, vm, $notify, $router} = await mountForm())
    await vm.saveFirmware()
    expect($notify).toHaveBeenCalledWith({text: 'Select firmware file first', type: 'warning'})

    await selectFile(wrapper, 'blink.elf')
    expect($notify).toHaveBeenCalledWith({text: 'File uploaded', type: 'info'})
    expect(vm.firmwareForm).toMatchObject({name: 'blink', filename: 'blink.elf'})
    await vm.saveFirmware()
    expect(iotlab.createFirmware).toHaveBeenCalledWith(vm.firmwareForm, expect.stringMatching(/^data:/))
    expect($notify).toHaveBeenCalledWith({text: 'firmware blink saved', type: 'success'})
    expect($router.push).toHaveBeenCalledWith({name: 'listFirmware'})
  })

  it('refuses the file names out of the alphabet', async () => {
    let vm, $notify
    ({wrapper, vm, $notify} = await mountForm())
    await selectFile(wrapper, 'my firmware.elf')
    expect($notify).toHaveBeenCalledWith(expect.objectContaining({type: 'error'}))
    expect(vm.firmwareForm.name).toBe(undefined)
  })

  it('updates a firmware, with or without a new file', async () => {
    let vm
    ({wrapper, vm} = await mountForm())
    await wrapper.setProps({firmware: {name: 'blink', filename: 'blink.elf', archi: 'm3', description: 'blink a led'}})
    expect(vm.firmwareForm).toMatchObject({name: 'blink', description: 'blink a led'})
    await vm.saveFirmware()
    expect(iotlab.updateFirmware).toHaveBeenCalledWith('blink', vm.firmwareForm)
    await selectFile(wrapper, 'blink2.elf')
    await vm.saveFirmware()
    expect(iotlab.updateFirmware).toHaveBeenLastCalledWith('blink', vm.firmwareForm, expect.stringMatching(/^data:/))
  })

  it('reports the errors of the save', async () => {
    iotlab.updateFirmware.mockRejectedValue({response: {data: {message: 'Firmware in use'}}})
    let vm, $notify
    ({wrapper, vm, $notify} = await mountForm({name: 'blink', filename: 'blink.elf'}))
    await vm.saveFirmware()
    expect($notify).toHaveBeenLastCalledWith({text: 'Firmware in use', type: 'error'})
  })

  it('downloads the file of the firmware', async () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    iotlab.getFirmwareFile.mockResolvedValue(new ArrayBuffer(4))
    let vm, $notify
    ({wrapper, vm, $notify} = await mountForm({name: 'blink', filename: 'blink.elf'}))
    await vm.download()
    expect(iotlab.getFirmwareFile).toHaveBeenCalledWith('blink')
    expect(click).toHaveBeenCalled()
    iotlab.getFirmwareFile.mockRejectedValue({response: {data: {}}})
    await vm.download()
    expect($notify).toHaveBeenCalledWith({text: 'Failed to download file', type: 'error'})
    click.mockRestore()
  })
})
