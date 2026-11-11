import { shallowMount, createLocalVue } from '@vue/test-utils'
import VueRouter from 'vue-router'
import $ from 'jquery'
import EmailForm from '@/components/EmailForm'
import { iotlab } from '@/rest'
vi.mock('@/rest')

const router = new VueRouter()
const localVue = createLocalVue()
localVue.use(VueRouter)
// Cannot test using VeeValidate due to a bug, should try different lib versions or wait for a fix
// https://github.com/vuejs/vue-test-utils/issues/829
//
// workaround:
// localVue.use(VeeValidate)
const errors = {
  has: vi.fn(),
  first: vi.fn(),
}

describe('EmailForm.vue', () => {

  it('should match snapshot', () => {
    const wrapper = shallowMount(EmailForm, {localVue, router, mocks: {errors}})
    expect(wrapper.element).toBeDefined()
    expect(wrapper.element).toMatchSnapshot()
  })

  it('should match snapshot with props', () => {
    const wrapper = shallowMount(EmailForm, {localVue, router, mocks: {errors}, propsData: {
      to: 'a@a.com, admin@iotlab.info',
      subject: 'subject',
      message: 'message',
    }})
    expect(wrapper.element).toBeDefined()
    expect(wrapper.element).toMatchSnapshot()
  })

  it('sends what was typed, the props unchanged', async () => {
    iotlab.sendMail.mockResolvedValue({})
    $.fn.modal = vi.fn()
    const $notify = vi.fn()
    const $validator = {validateAll: vi.fn().mockResolvedValue(true)}
    const propsData = {to: 'a@a.com', subject: 'subject', message: 'message'}
    const wrapper = shallowMount(EmailForm, {localVue, router, mocks: {errors, $notify, $validator}, propsData})
    await wrapper.find('input[name=recipients]').setValue('b@b.com, admin@iot-lab.info')
    await wrapper.find('input[name=subject]').setValue('maintenance')
    await wrapper.vm.send()
    expect(iotlab.sendMail).toHaveBeenCalledWith(['b@b.com', 'admin@iot-lab.info'], 'maintenance', 'message')
    expect(wrapper.props()).toEqual(propsData)
    expect($notify).toHaveBeenCalledWith({text: 'Email sent', type: 'success'})
  })

  it('takes the recipients of another user', async () => {
    const wrapper = shallowMount(EmailForm, {localVue, router, mocks: {errors}, propsData: {to: 'a@a.com'}})
    await wrapper.find('input[name=recipients]').setValue('typed@a.com')
    await wrapper.setProps({to: 'c@c.com'})
    expect(wrapper.find('input[name=recipients]').element.value).toEqual('c@c.com')
  })
})
