import { defaultConfig, fewLinks, linkColor, linkParams, measured, neighborParams, nodeLines, pairLines } from '@/assets/map3d/links'
import { BLE, IEEE802154, NODE_ANSWER, SET_ANSWER, neighbors } from './radio.fixtures'

const M3_1 = 'm3-1.saclay.iot-lab.info'
const M3_2 = 'm3-2.saclay.iot-lab.info'
const M3_3 = 'm3-3.saclay.iot-lab.info'
const M3_4 = 'm3-4.saclay.iot-lab.info'

describe('links.js lines of the node under the mouse', () => {
  it('draws the pairs heard both ways with their worse direction', () => {
    expect(nodeLines(NODE_ANSWER, M3_1, {metric: 'prr', threshold: null, direction: 'worse'})).toEqual([
      {from: M3_1, to: M3_2, value: 0.6},
    ])
  })

  it('draws the links from the node or to the node', () => {
    expect(nodeLines(NODE_ANSWER, M3_1, {metric: 'prr', threshold: null, direction: 'from'})).toEqual([
      {from: M3_1, to: M3_2, value: 0.9},
      {from: M3_1, to: M3_3, value: 0.3},
    ])
    expect(nodeLines(NODE_ANSWER, M3_1, {metric: 'prr', threshold: null, direction: 'to'})).toEqual([
      {from: M3_1, to: M3_2, value: 0.6},
    ])
  })

  it('hides the links under the threshold of the metric', () => {
    expect(nodeLines(NODE_ANSWER, M3_1, {metric: 'prr', threshold: 0.5, direction: 'from'})).toEqual([
      {from: M3_1, to: M3_2, value: 0.9},
    ])
    expect(nodeLines(NODE_ANSWER, M3_1, {metric: 'rssi', threshold: -80, direction: 'from'})).toEqual([
      {from: M3_1, to: M3_2, value: -60},
    ])
  })

  it('takes the lower RSSI as the worse direction', () => {
    expect(nodeLines(NODE_ANSWER, M3_1, {metric: 'rssi', threshold: null, direction: 'worse'})).toEqual([
      {from: M3_1, to: M3_2, value: -64},
    ])
  })

  it('leaves out a direction without a value of the metric', () => {
    expect(nodeLines(NODE_ANSWER, M3_1, {metric: 'lqi', threshold: null, direction: 'worse'})).toEqual([])
    expect(nodeLines(NODE_ANSWER, M3_1, {metric: 'lqi', threshold: null, direction: 'from'})).toEqual([
      {from: M3_1, to: M3_2, value: 250},
      {from: M3_1, to: M3_3, value: 120},
    ])
  })
})

describe('links.js lines inside a set of nodes', () => {
  it('draws each pair heard both ways once, with its worse direction', () => {
    expect(pairLines(SET_ANSWER, {metric: 'prr', threshold: null})).toEqual([
      {from: M3_1, to: M3_2, value: 0.6},
      {from: M3_2, to: M3_3, value: 0.7},
    ])
  })

  it('hides the pairs whose worse direction is under the threshold', () => {
    expect(pairLines(SET_ANSWER, {metric: 'prr', threshold: 0.7})).toEqual([
      {from: M3_2, to: M3_3, value: 0.7},
    ])
  })
})

describe('links.js nodes of an answer', () => {
  it('tells the nodes measured in the configuration from the others', () => {
    expect(measured(NODE_ANSWER, M3_1)).toBe(true)
    expect(measured(NODE_ANSWER, M3_4)).toBe(false)
    expect(measured(NODE_ANSWER, 'm3-9.saclay.iot-lab.info')).toBe(false)
  })
})

describe('links.js colors', () => {
  it('goes from a dim violet for the weakest links to a light one for the strongest', () => {
    expect(linkColor('prr', 0)).toBe('#846ad6')
    expect(linkColor('prr', 0.5)).toBe('#b2a5ed')
    expect(linkColor('prr', 1)).toBe('#e5e0ff')
  })

  it('interpolates between the steps of the scale', () => {
    expect(linkColor('prr', 0.125)).toBe('#8f79dc')
  })

  it('keeps the values out of the range of the metric at its ends', () => {
    expect(linkColor('rssi', -120)).toBe('#846ad6')
    expect(linkColor('rssi', -10)).toBe('#e5e0ff')
    expect(linkColor('lqi', 255)).toBe('#e5e0ff')
  })
})

describe('links.js requests of a set of nodes', () => {
  const CONFIG = {radio: 'ieee802154', channel: 26, power: 3, direction: 'worse'}

  it('lets the API apply a threshold of PRR or RSSI', () => {
    expect(linkParams({...CONFIG, metric: 'prr', threshold: 0.5})).toEqual({channel: 26, power: 3, min_prr: 0.5})
    expect(linkParams({...CONFIG, metric: 'rssi', threshold: -70})).toEqual({channel: 26, power: 3, min_rssi: -70})
  })

  it('applies a threshold of LQI or no threshold in the portal', () => {
    expect(linkParams({...CONFIG, metric: 'lqi', threshold: 200})).toEqual({channel: 26, power: 3})
    expect(linkParams({...CONFIG, metric: 'prr', threshold: null})).toEqual({channel: 26, power: 3})
  })
})

describe('links.js configuration', () => {
  it('starts on the default configuration of the first radio, with PRR and the worse direction', () => {
    expect(defaultConfig([IEEE802154, BLE])).toEqual({radio: 'ieee802154', channel: 26, power: 3, metric: 'prr', threshold: null, direction: 'worse'})
  })
})

describe('links.js all the links of a configuration', () => {
  it('draws them when they make 2000 lines at most', () => {
    expect(fewLinks(neighbors([2000, 2000]))).toBe(true)
    expect(fewLinks(neighbors([2000, 2001]))).toBe(false)
  })

  it('counts them above a threshold of PRR, or all of them for another metric', () => {
    const config = {radio: 'ieee802154', channel: 26, power: 3, direction: 'worse'}
    expect(neighborParams({...config, metric: 'prr', threshold: 0.5})).toEqual({channel: 26, power: 3, min_prr: 0.5})
    expect(neighborParams({...config, metric: 'rssi', threshold: -70})).toEqual({channel: 26, power: 3})
  })
})
