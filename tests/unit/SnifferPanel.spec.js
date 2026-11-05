import { shallowMount, createLocalVue } from '@vue/test-utils'
import Notifications from 'vue-notification'
import SnifferPanel from '@/components/SnifferPanel'

const localVue = createLocalVue()
localVue.use(Notifications)

class FakeWebSocket {
  close () {
    this.closed = true
  }
}

describe('SnifferPanel.vue', () => {
  beforeEach(() => {
    global.WebSocket = FakeWebSocket
  })

  function open () {
    const propsData = {
      node: 'm3-1.grenoble.iot-lab.info',
      expId: 1,
      user: 'user',
      token: 'token',
    }
    const wrapper = shallowMount(SnifferPanel, {localVue, propsData})
    wrapper.vm.toggle()
    return wrapper
  }

  it('closes when the websocket closes', () => {
    const wrapper = open()
    expect(wrapper.vm.attached).toBe(true)
    wrapper.vm.$ws.onclose({reason: ''})
    expect(wrapper.vm.attached).toBe(false)
    expect(wrapper.vm.status).toBe('closed')
  })

  it('closes the websocket with the component', () => {
    const wrapper = open()
    const ws = wrapper.vm.$ws
    wrapper.destroy()
    expect(ws.closed).toBe(true)
  })
})
