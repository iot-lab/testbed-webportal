// Answers of the radio routes of the API (testbed manager, /sites/<site>/radio)
// for the specs of the links between the nodes

export const MEASURE = '20261106T220012Z'

// GET /sites/saclay/radio: the current view of each radio of the site
export const IEEE802154 = {
  site: 'saclay',
  radio: 'ieee802154',
  measure: MEASURE,
  date: '2026-11-06T22:00:12Z',
  oldest: '2026-10-02T21:00:05Z',
  channels: [11, 26],
  powers: [-17, 3],
  default: {channel: 26, power: 3},
  candidates: 4,
  measured: 3,
  links: 24,
}

export const BLE = {
  ...IEEE802154,
  radio: 'ble',
  measure: '20261107T220001Z',
  date: '2026-11-07T22:00:01Z',
  oldest: '2026-11-07T22:00:01Z',
  channels: [37, 38, 39],
  powers: [0, 8],
  default: {channel: 37, power: 0},
}

export function radioNode (name, measured = MEASURE) {
  return {node: name, network_address: `${name}.saclay.iot-lab.info`, x: '1', y: '1', z: '2', measured}
}

// a direction of a pair of nodes, out of 50 frames sent
export function link (tx, rx, {prr, rssi, lqi}) {
  const sent = 50
  return {
    tx,
    rx,
    sent,
    received: Math.round(prr * sent),
    prr,
    rssi,
    rssi_std: 1.5,
    rssi_min: Math.floor(rssi) - 2,
    rssi_max: Math.ceil(rssi) + 2,
    lqi,
    measure: MEASURE,
  }
}

function links (nodes, items) {
  return {site: 'saclay', radio: 'ieee802154', configuration: {channel: 26, power: 3}, nodes, items, truncated: false}
}

// GET .../links?node=m3-1: both directions with m3-2, from m3-1 only with
// m3-3, m3-4 not measured in this configuration
export const NODE_ANSWER = links([radioNode('m3-1'), radioNode('m3-2'), radioNode('m3-3'), radioNode('m3-4', null)], [
  link('m3-1', 'm3-2', {prr: 0.9, rssi: -60, lqi: 250}),
  link('m3-2', 'm3-1', {prr: 0.6, rssi: -64, lqi: null}),
  link('m3-1', 'm3-3', {prr: 0.3, rssi: -85, lqi: 120}),
])

// GET .../links?node=m3-4: a node without a measure in this configuration
export const NOT_MEASURED_ANSWER = links([radioNode('m3-4', null)], [])

// GET .../links?nodes=m3-1,m3-2,m3-3, or GET .../links: the links inside
// these nodes
export const SET_ANSWER = links([radioNode('m3-1'), radioNode('m3-2'), radioNode('m3-3')], [
  link('m3-2', 'm3-3', {prr: 0.8, rssi: -70, lqi: 200}),
  link('m3-1', 'm3-2', {prr: 0.9, rssi: -60, lqi: 250}),
  link('m3-3', 'm3-2', {prr: 0.7, rssi: -72, lqi: 190}),
  link('m3-2', 'm3-1', {prr: 0.6, rssi: -64, lqi: 240}),
  link('m3-1', 'm3-3', {prr: 0.3, rssi: -85, lqi: 120}),
])

// GET .../neighbors: how many nodes each node hears above the threshold
export function neighbors (hears) {
  return {
    site: 'saclay',
    radio: 'ieee802154',
    configuration: {channel: 26, power: 3},
    items: hears.map((count, i) => ({node: `m3-${i + 1}`, network_address: `m3-${i + 1}.saclay.iot-lab.info`, measured: MEASURE, hears: count, heard_by: count})),
  }
}
