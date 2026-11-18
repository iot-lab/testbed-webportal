import { shallowMount } from '@vue/test-utils'
import PeriodSlider from '@/components/PeriodSlider'

const months = ['2026-01', '2026-02', '2026-03', '2026-04', '2026-05']

function mount (value) {
  return shallowMount(PeriodSlider, {propsData: {months, value}})
}

describe('PeriodSlider.vue', () => {

  it('shows the window and its number of months', () => {
    const wrapper = mount({from: '2026-02', to: '2026-04'})
    expect(wrapper.text()).toContain('from 2026-02')
    expect(wrapper.text()).toContain('3 months')
    expect(wrapper.text()).toContain('to 2026-04')
    expect(wrapper.find('.period-slider-range').attributes('style')).toContain('left: 25%')
  })

  it('moves a handle, never past the other one', async () => {
    const wrapper = mount({from: '2026-02', to: '2026-04'})
    const [from, to] = wrapper.findAll('input').wrappers
    from.element.value = '0'
    await from.trigger('input')
    to.element.value = '0'
    await to.trigger('input')
    expect(wrapper.emitted('input')).toEqual([
      [{from: '2026-01', to: '2026-04'}],
      [{from: '2026-02', to: '2026-02'}],
    ])
  })

})
