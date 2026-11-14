import { mount } from '@vue/test-utils'
import RadioLinksBar from '@/components/RadioLinksBar'
import { BLE, IEEE802154 } from './radio.fixtures'

const CONFIG = {radio: 'ieee802154', channel: 26, power: 3, metric: 'prr', threshold: null, direction: 'worse'}

function options (wrapper, name) {
  return wrapper.findAll(`select[name=${name}] option`).wrappers.map(option => option.text())
}

function bar (summaries, value = CONFIG, props = {shown: true}) {
  return mount(RadioLinksBar, {propsData: {summaries, value, ...props}})
}

describe('RadioLinksBar.vue', () => {

  it('shows only its title and the switch of the links while they are off', async () => {
    const wrapper = bar([IEEE802154], CONFIG, {shown: false})
    expect(wrapper.find('label[for=radio-links-shown]').text()).toBe('Radio link settings')
    expect(wrapper.find('#radio-links-shown').element.checked).toBe(false)
    expect(wrapper.find('select').exists()).toBe(false)
    expect(wrapper.find('button').exists()).toBe(false)
    await wrapper.find('#radio-links-shown').setChecked(true)
    expect(wrapper.emitted().shown).toEqual([[true]])
  })

  it('folds and unfolds its settings with the button of its header', async () => {
    const wrapper = bar([IEEE802154], CONFIG, {shown: true, folded: true})
    const button = wrapper.find('button')
    expect(wrapper.find('select').exists()).toBe(false)
    expect(button.attributes('aria-expanded')).toBe('false')
    expect(button.text()).toBe('Show the settings')
    await button.trigger('click')
    expect(wrapper.emitted().folded).toEqual([[false]])
    await wrapper.setProps({folded: false})
    expect(wrapper.find('select[name=channel]').exists()).toBe(true)
    expect(button.attributes('aria-expanded')).toBe('true')
    await wrapper.find('#radio-links-shown').setChecked(false)
    expect(wrapper.emitted().shown).toEqual([[false]])
  })

  it('offers the channels and the powers measured with the radio', () => {
    const wrapper = bar([IEEE802154])
    expect(options(wrapper, 'channel')).toEqual(['11', '26'])
    expect(options(wrapper, 'power')).toEqual(['-17 dBm', '3 dBm'])
    expect(wrapper.find('select[name=radio]').exists()).toBe(false)
  })

  it('offers a choice of radio when the site has several', () => {
    expect(options(bar([IEEE802154, BLE]), 'radio')).toEqual(['IEEE 802.15.4', 'BLE'])
  })

  it('changes the configuration with a selector', async () => {
    const wrapper = bar([IEEE802154])
    await wrapper.findAll('select[name=channel] option').at(0).setSelected()
    await wrapper.findAll('select[name=direction] option').at(1).setSelected()
    expect(wrapper.emitted().input).toEqual([
      [{...CONFIG, channel: 11}],
      [{...CONFIG, direction: 'from'}],
    ])
  })

  it('starts another radio on its default channel and power', async () => {
    const wrapper = bar([IEEE802154, BLE])
    await wrapper.findAll('select[name=radio] option').at(1).setSelected()
    expect(wrapper.emitted().input).toEqual([[{...CONFIG, radio: 'ble', channel: 37, power: 0}]])
    await wrapper.setProps({value: {...CONFIG, radio: 'ble', channel: 37, power: 0}})
    expect(options(wrapper, 'channel')).toEqual(['37', '38', '39'])
  })

  it('offers the thresholds of the metric, and none after a change of metric', async () => {
    const wrapper = bar([IEEE802154], {...CONFIG, threshold: 0.5})
    expect(options(wrapper, 'threshold')).toEqual(['any', '10 %', '50 %', '90 %'])
    await wrapper.findAll('select[name=metric] option').at(1).setSelected()
    expect(wrapper.emitted().input).toEqual([[{...CONFIG, metric: 'rssi', threshold: null}]])
    await wrapper.setProps({value: {...CONFIG, metric: 'rssi'}})
    expect(options(wrapper, 'threshold')).toEqual(['any', '-90 dBm', '-80 dBm', '-70 dBm'])
  })

  it('shows the dates of the data of the radio', async () => {
    const wrapper = bar([IEEE802154, BLE])
    expect(wrapper.text()).toContain('Data of 2026-10-02 to 2026-11-06')
    await wrapper.setProps({value: {...CONFIG, radio: 'ble', channel: 37, power: 0}})
    expect(wrapper.text()).toContain('Data of 2026-11-07')
    expect(wrapper.text()).not.toContain(' to 2026-11-07')
  })

  it('shows the ends of the scale of the metric', async () => {
    const wrapper = bar([IEEE802154])
    const ends = () => wrapper.findAll('.radio-scale-end').wrappers.map(end => end.text())
    expect(ends()).toEqual(['0 %', '100 %'])
    await wrapper.setProps({value: {...CONFIG, metric: 'rssi'}})
    expect(ends()).toEqual(['-100 dBm', '-30 dBm'])
  })

})
