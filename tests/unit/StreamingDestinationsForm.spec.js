import { shallowMount } from '@vue/test-utils'
import StreamingDestinationsForm from '@/components/StreamingDestinationsForm'
import { iotlab } from '@/rest'

vi.mock('@/rest')

const DESTINATIONS = [
  {name: 'influx', url: 'https://influx.example.org/api/v2/write?org=lab&bucket=iotlab', auth: 'token', secret_set: true},
  {name: 'victoria', url: 'https://vm.example.org/write', auth: 'none', secret_set: false},
]

function flush () {
  return new Promise(resolve => setTimeout(resolve))
}

async function mountForm () {
  const $notify = vi.fn()
  const wrapper = shallowMount(StreamingDestinationsForm, {mocks: {$notify}})
  await flush()
  return {wrapper, vm: wrapper.vm, $notify}
}

beforeEach(() => {
  vi.resetAllMocks()
  iotlab.getStreamingDestinations.mockResolvedValue(DESTINATIONS.map(dest => ({...dest})))
  iotlab.createStreamingDestination.mockResolvedValue({})
  iotlab.updateStreamingDestination.mockResolvedValue({})
  iotlab.deleteStreamingDestination.mockResolvedValue({})
  vi.stubGlobal('confirm', vi.fn(() => true))
})

describe('StreamingDestinationsForm.vue', () => {
  it('lists the destinations of the user', async () => {
    const {wrapper} = await mountForm()
    const rows = wrapper.findAll('tbody tr')
    expect(rows).toHaveLength(2)
    expect(rows.at(0).text()).toContain('influx')
    expect(rows.at(0).text()).toContain('(secret set)')
    expect(rows.at(1).text()).not.toContain('(secret set)')
  })

  it('tells when there is no destination', async () => {
    iotlab.getStreamingDestinations.mockResolvedValue([])
    const {wrapper} = await mountForm()
    expect(wrapper.find('table').exists()).toBe(false)
    expect(wrapper.text()).toContain('No destination')
  })

  it('shows the error of the list', async () => {
    iotlab.getStreamingDestinations.mockRejectedValue({response: {data: {}}})
    const {$notify} = await mountForm()
    expect($notify).toHaveBeenCalledWith({text: 'An error occured', type: 'error'})
  })

  it('opens and closes the form from its buttons', async () => {
    const {wrapper} = await mountForm()
    await wrapper.find('button.btn-primary').trigger('click')
    expect(wrapper.find('form h6').text()).toEqual('New destination')
    await wrapper.find('form button.btn-secondary').trigger('click')
    expect(wrapper.find('form').exists()).toBe(false)
    await wrapper.findAll('tbody tr').at(0).find('button.btn-outline-primary').trigger('click')
    expect(wrapper.find('form h6').text()).toEqual('Edit influx')
    expect(wrapper.find('#dest-name').attributes('disabled')).toEqual('disabled')
  })

  it('validates the name and the URL', async () => {
    const {vm} = await mountForm()
    vm.newDestination()
    vm.form.url = 'https://influx.example.org/write'
    for (const name of ['iotlab', 'my influx', 'x'.repeat(33)]) {
      vm.form.name = name
      expect(vm.nameValid).toBe(false)
    }
    vm.form.name = 'my_influx-2'
    expect(vm.nameValid).toBe(true)
    for (const url of ['http://influx.example.org/write', 'https://user:pwd@influx.example.org/write',
      'https://influx.example.org/write#write', 'influx.example.org']) {
      vm.form.url = url
      expect(vm.urlValid).toBe(false)
      expect(vm.formValid).toBe(false)
    }
    vm.form.url = 'https://influx.example.org/api/v2/write?org=lab'
    expect(vm.formValid).toBe(true)
  })

  it('needs the secret of a new authentication, user:password for basic', async () => {
    const {vm} = await mountForm()
    vm.newDestination()
    Object.assign(vm.form, {name: 'vm', url: 'https://vm.example.org/write', auth: 'basic'})
    expect(vm.formValid).toBe(false)
    vm.form.secret = 'user'
    expect(vm.secretValid).toBe(false)
    expect(vm.formValid).toBe(false)
    vm.form.secret = 'user:pwd'
    expect(vm.formValid).toBe(true)
  })

  it('adds a destination with its secret', async () => {
    const {vm, $notify} = await mountForm()
    vm.newDestination()
    Object.assign(vm.form, {name: 'new', url: 'https://new.example.org/write', auth: 'bearer', secret: 'tok'})
    await vm.saveDestination()
    expect(iotlab.createStreamingDestination).toHaveBeenCalledWith(
      {name: 'new', url: 'https://new.example.org/write', auth: 'bearer', secret: 'tok'})
    expect($notify).toHaveBeenCalledWith({text: 'Destination new saved', type: 'success'})
    expect(vm.form).toBe(null)
    expect(iotlab.getStreamingDestinations).toHaveBeenCalledTimes(2)
  })

  it('keeps the stored secret when the authentication is the same', async () => {
    const {vm} = await mountForm()
    vm.editDestination(vm.destinations[0])
    expect(vm.secretKept).toBe(true)
    expect(vm.secretPlaceholder).toEqual('(unchanged)')
    expect(vm.formValid).toBe(true)
    vm.form.url = 'https://influx2.example.org/api/v2/write?org=lab'
    await vm.saveDestination()
    expect(iotlab.updateStreamingDestination).toHaveBeenCalledWith(
      'influx', {name: 'influx', url: 'https://influx2.example.org/api/v2/write?org=lab', auth: 'token'})
  })

  it('needs a new secret when the authentication changes', async () => {
    const {vm} = await mountForm()
    vm.editDestination(vm.destinations[0])
    vm.form.auth = 'bearer'
    expect(vm.secretKept).toBe(false)
    expect(vm.secretPlaceholder).toEqual('')
    expect(vm.formValid).toBe(false)
  })

  it('keeps the form and shows the error of a refused destination', async () => {
    iotlab.createStreamingDestination.mockRejectedValue({response: {data: {message: 'URL refused'}}})
    const {vm, $notify} = await mountForm()
    vm.newDestination()
    Object.assign(vm.form, {name: 'bad', url: 'https://bad.example.org/write'})
    await vm.saveDestination()
    expect($notify).toHaveBeenCalledWith({text: 'URL refused', type: 'error'})
    expect(vm.form).not.toBe(null)
  })

  it('deletes a destination after confirmation', async () => {
    confirm.mockReturnValue(false)
    const {vm, $notify} = await mountForm()
    await vm.deleteDestination('victoria')
    expect(iotlab.deleteStreamingDestination).not.toHaveBeenCalled()

    confirm.mockReturnValue(true)
    vm.editDestination(vm.destinations[1])
    await vm.deleteDestination('victoria')
    expect(confirm).toHaveBeenLastCalledWith('Delete destination victoria?')
    expect(iotlab.deleteStreamingDestination).toHaveBeenCalledWith('victoria')
    expect($notify).toHaveBeenCalledWith({text: 'Destination victoria deleted', type: 'success'})
    expect(vm.form).toBe(null)
  })

  it('shows longer the refusal of a destination used by profiles', async () => {
    iotlab.deleteStreamingDestination.mockRejectedValue({response: {data: {message: 'used by the profile consumption'}}})
    const {vm, $notify} = await mountForm()
    await vm.deleteDestination('influx')
    expect($notify).toHaveBeenCalledWith({text: 'used by the profile consumption', type: 'error', duration: 8000})
  })

  it('tests a destination and reports each outcome', async () => {
    const {vm, $notify} = await mountForm()

    iotlab.testStreamingDestination.mockResolvedValueOnce({ok: true})
    const testing = vm.testDestination('influx')
    expect(vm.testing).toEqual('influx')
    await testing
    expect(vm.testing).toBe(null)
    expect($notify).toHaveBeenLastCalledWith({text: 'Test point written to influx', type: 'success'})

    iotlab.testStreamingDestination.mockResolvedValueOnce({ok: false, error: '401 Unauthorized'})
    await vm.testDestination('influx')
    expect($notify).toHaveBeenLastCalledWith({title: 'Test of influx failed', text: '401 Unauthorized', type: 'error', duration: 8000})

    iotlab.testStreamingDestination.mockRejectedValueOnce({response: {data: {detail: 'unknown destination'}}})
    await vm.testDestination('influx')
    expect($notify).toHaveBeenLastCalledWith({title: 'Test of influx failed', text: 'unknown destination', type: 'error'})

    iotlab.testStreamingDestination.mockRejectedValueOnce(new Error('Network Error'))
    await vm.testDestination('influx')
    expect($notify).toHaveBeenLastCalledWith({title: 'Test of influx failed', text: 'Network Error', type: 'error'})
    expect(vm.testing).toBe(null)
  })
})
