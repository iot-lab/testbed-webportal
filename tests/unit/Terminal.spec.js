import { TextEncoder } from 'util'
import { shallowMount, createLocalVue } from '@vue/test-utils'
import Notifications from 'vue-notification'
import Terminal from '@/components/Terminal'

const mockTerminal = {
  cols: 80,
  rows: 24,
  options: undefined,
  textarea: {addEventListener: jest.fn()},
  loadAddon: jest.fn(),
  open: jest.fn(),
  onResize: jest.fn(),
  onTitleChange: jest.fn(),
  onData: jest.fn(),
  onKey: jest.fn(),
  focus: jest.fn(),
  write: jest.fn(),
  dispose: jest.fn(),
}

jest.mock('xterm', () => ({
  Terminal: jest.fn().mockImplementation(options => {
    mockTerminal.options = options
    return mockTerminal
  }),
}))
jest.mock('xterm-addon-fit', () => ({
  FitAddon: jest.fn().mockImplementation(() => ({fit: jest.fn()})),
}))

const localVue = createLocalVue()
localVue.use(Notifications)

class FakeWebSocket {
  constructor (url) {
    this.url = url
    this.sent = []
  }

  send (data) {
    this.sent.push(data)
  }

  close () {
    this.closed = true
  }
}

describe('Terminal.vue', () => {
  beforeEach(() => {
    global.WebSocket = FakeWebSocket
    global.TextEncoder = TextEncoder
    jest.clearAllMocks()
  })

  function shell () {
    const propsData = {
      node: 'a8-1.grenoble.iot-lab.info',
      expId: 1,
      user: 'user',
      token: 'token',
    }
    const wrapper = shallowMount(Terminal, {localVue, propsData})
    wrapper.vm.mode = 'shell'
    wrapper.vm.attach()
    wrapper.vm.connect()
    return wrapper
  }

  it('opens the shell route, without end of line conversion', () => {
    const wrapper = shell()
    expect(wrapper.vm.ws.url).toContain('/grenoble/1/a8-1/shell')
    expect(wrapper.vm.ws.binaryType).toBe('arraybuffer')
    expect(mockTerminal.options.convertEol).toBe(false)
  })

  it('sends its size and every key', () => {
    const ws = shell().vm.ws
    ws.onopen()
    expect(ws.sent).toEqual([JSON.stringify({resize: {cols: 80, rows: 24}})])
    mockTerminal.onData.mock.calls[0][0]('ls')
    expect(Array.from(ws.sent[1])).toEqual([0x6c, 0x73])
  })

  it('cuts a large paste', () => {
    const ws = shell().vm.ws
    ws.onopen()
    mockTerminal.onData.mock.calls[0][0]('a'.repeat(70000))
    expect(ws.sent.slice(1).map(data => data.length)).toEqual([32768, 32768, 4464])
  })

  it('writes binary messages and shows errors', () => {
    const wrapper = shell()
    wrapper.vm.$notify = jest.fn()
    wrapper.vm.ws.onmessage({data: new Uint8Array([0x41]).buffer})
    expect(Array.from(mockTerminal.write.mock.calls[0][0])).toEqual([0x41])
    wrapper.vm.ws.onmessage({data: JSON.stringify({error: 'Idle timeout'})})
    expect(wrapper.vm.$notify).toHaveBeenCalled()
  })

  it('ignores the end of a replaced connection', () => {
    const wrapper = shell()
    const ws = wrapper.vm.ws
    wrapper.vm.disconnect()
    ws.onclose({})
    expect(wrapper.vm.attached).toBe(true)
  })
})
