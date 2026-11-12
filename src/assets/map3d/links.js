// Radio links between the nodes of a site, from the answers of the radio
// routes of the API (/sites/<site>/radio/<radio>/links and /neighbors): the
// lines of the 3D map and their colors.

// The metrics of a direction of a pair of nodes, with the thresholds offered.
// Each one is better when higher: the worse direction of a pair is the one
// with the lower value
export const METRICS = {
  prr: {label: 'PRR', domain: [0, 1], thresholds: [0.1, 0.5, 0.9], format: value => `${Math.round(value * 100)} %`},
  rssi: {label: 'RSSI', domain: [-100, -30], thresholds: [-90, -80, -70], format: value => `${Math.round(value)} dBm`},
  lqi: {label: 'LQI', domain: [0, 255], thresholds: [100, 200, 250], format: value => `${Math.round(value)}`},
}

export const RADIOS = {
  ieee802154: 'IEEE 802.15.4',
  ble: 'BLE',
}

// direction of the links of the node under the mouse; the links inside a set
// of nodes always take the worse of the two
export const DIRECTIONS = {
  worse: 'worse of the two',
  from: 'from the node under the mouse',
  to: 'to the node under the mouse',
}

// Steps of the color scale, weakest to strongest: one violet hue, the hue
// that the states of the nodes don't use. The weakest is dim on the dark
// background of the map (2.75:1), the strongest light
export const SCALE = ['#846ad6', '#9a88e2', '#b2a5ed', '#cbc2f7', '#e5e0ff']

// all the links of a configuration are drawn when they make this many lines
// at most
export const MAX_LINES = 2000

// configuration of the links shown at first, from the answer to GET
// /sites/<site>/radio: the default one of the first radio of the site
export function defaultConfig (summaries) {
  const summary = summaries[0]
  return {
    radio: summary.radio,
    channel: summary.default.channel,
    power: summary.default.power,
    metric: 'prr',
    threshold: null,
    direction: 'worse',
  }
}

function metricValue (link, metric) {
  const value = link[metric]
  return value === null || value === undefined ? null : value
}

function aboveThreshold (value, threshold) {
  return value !== null && (threshold === null || threshold === undefined || value >= threshold)
}

// the worse direction of a pair, none when a direction has no value
function worse (direct, reverse) {
  if (direct === null || direct === undefined || reverse === null || reverse === undefined) {
    return null
  }
  return Math.min(direct, reverse)
}

// network address of a node of an answer, as the API builds it
function address (answer, name) {
  return `${name}.${answer.site}.iot-lab.info`
}

function byEnds (a, b) {
  return a.from.localeCompare(b.from) || a.to.localeCompare(b.to)
}

// Lines of a node, from the answer to GET .../links?node=<name>: one per node
// it has a link with, in the direction asked ('from' the node, 'to' the node,
// or the 'worse' of the two), above the threshold of the metric
export function nodeLines (answer, nodeAddress, {metric, threshold, direction}) {
  const name = nodeAddress.split('.')[0]
  const from = new Map()
  const to = new Map()
  for (const link of answer.items) {
    if (link.tx === name) {
      from.set(link.rx, metricValue(link, metric))
    } else if (link.rx === name) {
      to.set(link.tx, metricValue(link, metric))
    }
  }
  const lines = []
  for (const other of new Set([...from.keys(), ...to.keys()])) {
    let value
    if (direction === 'from') {
      value = from.has(other) ? from.get(other) : null
    } else if (direction === 'to') {
      value = to.has(other) ? to.get(other) : null
    } else {
      value = worse(from.get(other), to.get(other))
    }
    if (aboveThreshold(value, threshold)) {
      lines.push({from: nodeAddress, to: address(answer, other), value})
    }
  }
  return lines.sort(byEnds)
}

// Lines inside a set of nodes, from the answer to GET .../links?nodes=... or
// to GET .../links: one per pair heard both ways, with its worse direction,
// above the threshold of the metric
export function pairLines (answer, {metric, threshold}) {
  const values = new Map(answer.items.map(link => [`${link.tx} ${link.rx}`, metricValue(link, metric)]))
  const lines = []
  for (const link of answer.items) {
    if (link.tx < link.rx) {
      const value = worse(values.get(`${link.tx} ${link.rx}`), values.get(`${link.rx} ${link.tx}`))
      if (aboveThreshold(value, threshold)) {
        lines.push({from: address(answer, link.tx), to: address(answer, link.rx), value})
      }
    }
  }
  return lines.sort(byEnds)
}

// whether a node was measured in the configuration of an answer: the links of
// a node that was not are unknown, not absent
export function measured (answer, nodeAddress) {
  return answer.nodes.some(node => node.network_address === nodeAddress && node.measured !== null)
}

// color of a value of a metric, on the scale between the ends of its domain
export function linkColor (metric, value) {
  const [low, high] = METRICS[metric].domain
  const position = Math.min(1, Math.max(0, (value - low) / (high - low))) * (SCALE.length - 1)
  const step = Math.min(Math.floor(position), SCALE.length - 2)
  const share = position - step
  const start = rgb(SCALE[step])
  const end = rgb(SCALE[step + 1])
  return '#' + start.map((channel, i) => Math.round(channel + share * (end[i] - channel)).toString(16).padStart(2, '0')).join('')
}

function rgb (hex) {
  return [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
}

// query of the links inside a set of nodes: the API applies the thresholds of
// PRR and RSSI, the portal the one of LQI
export function linkParams ({channel, power, metric, threshold}) {
  const params = {channel, power}
  if (threshold !== null && threshold !== undefined) {
    if (metric === 'prr') {
      params.min_prr = threshold
    } else if (metric === 'rssi') {
      params.min_rssi = threshold
    }
  }
  return params
}

// query of the count of the links of a configuration (GET .../neighbors),
// which only knows a threshold of PRR: for another metric, all the links
export function neighborParams ({channel, power, metric, threshold}) {
  const params = {channel, power}
  if (metric === 'prr' && threshold !== null && threshold !== undefined) {
    params.min_prr = threshold
  }
  return params
}

// whether all the links of a configuration make MAX_LINES lines at most, from
// the answer to GET .../neighbors: the pairs heard both ways are at most half
// of the links that the nodes hear
export function fewLinks (neighbors) {
  const links = neighbors.items.reduce((sum, node) => sum + node.hears, 0)
  return links <= 2 * MAX_LINES
}
