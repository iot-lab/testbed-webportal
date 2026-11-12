// Answers of the REST API used by the end to end tests: two sites, a user
// with one running experiment. Fictional users.

// the clock of the browser is set to this time
export const NOW = new Date('2026-11-12T10:00:00Z')

export const USER = {
  login: 'alice',
  firstName: 'Alice',
  lastName: 'Martin',
  email: 'alice@example.org',
  organization: 'Example University',
  city: 'Paris',
  country: 'France',
  category: 'Academic',
  motivations: 'RIOT lab sessions',
  groups: ['training'],
  status: 'active',
}

export const ADMIN = {...USER, login: 'root', firstName: 'Root', lastName: 'Admin', email: 'root@example.org', groups: ['admin']}

function node (archi, site, id, state = 'Alive') {
  const prefix = archi.split(':')[0]
  return {
    archi,
    site,
    network_address: `${prefix}-${id}.${site}.iot-lab.info`,
    state,
    uid: (0xa000 + id).toString(16),
    x: String(id),
    y: '1',
    z: '2',
    mobile: 0,
    mobility_type: ' ',
    camera: 0,
  }
}

export const NODES = [
  ...[1, 2, 3, 4, 5, 6].map(id => node('m3:at86rf231', 'grenoble', id, id === 6 ? 'Suspected' : 'Alive')),
  ...[1, 2, 3].map(id => node('a8:at86rf231', 'grenoble', id)),
  ...[1, 2, 3, 4].map(id => node('m3:at86rf231', 'saclay', id, id <= 2 ? 'Busy' : 'Alive')),
  ...[1, 2, 3].map(id => node('st-lrwan1:sx1276', 'saclay', id, id === 1 ? 'Busy' : 'Alive')),
]

export const SITES = [{site: 'grenoble'}, {site: 'saclay'}]

// the nodes of each site and archi, by state
function states (nodes) {
  const ids = {}
  for (const n of nodes) {
    (ids[n.state] = ids[n.state] || []).push(n.network_address.split('.')[0].split('-').pop())
  }
  return Object.entries(ids).map(([state, list]) => ({state, ids: list.join('+')}))
}

export const NODES_IDS = SITES.map(({site}) => ({
  site,
  archis: [...new Set(NODES.filter(n => n.site === site).map(n => n.archi))].map(archi => ({
    archi,
    states: states(NODES.filter(n => n.site === site && n.archi === archi)),
  })),
}))

export const SITES_DETAILS = NODES_IDS

const RUNNING_NODES = ['m3-1.saclay.iot-lab.info', 'm3-2.saclay.iot-lab.info', 'st-lrwan1-1.saclay.iot-lab.info']

export const RUNNING = {
  id: 123,
  name: 'riot-lora',
  user: 'alice',
  state: 'Running',
  type: 'physical',
  nb_nodes: 3,
  nodes: RUNNING_NODES,
  submission_date: '2026-11-12T09:39:00Z',
  scheduled_date: '1970-01-01T00:00:00Z',
  start_date: '2026-11-12T09:40:00Z',
  stop_date: '1970-01-01T00:00:00Z',
  submitted_duration: 60,
  effective_duration: 20,
}

export const SCHEDULED = {
  ...RUNNING,
  id: 124,
  name: 'night-measures',
  state: 'Waiting',
  nodes: ['m3-3.grenoble.iot-lab.info', 'm3-4.grenoble.iot-lab.info'],
  nb_nodes: 2,
  scheduled_date: '2026-11-12T22:00:00Z',
  start_date: '1970-01-01T00:00:00Z',
  effective_duration: 0,
}

export const EXPERIMENT = {
  ...RUNNING,
  firmwareassociations: [{nodes: RUNNING_NODES.slice(0, 2), firmwarename: 'tutorial_m3.elf'}],
  profileassociations: [{nodes: RUNNING_NODES.slice(0, 2), profilename: 'consumption'}],
}

export const DEPLOYMENT = {0: RUNNING_NODES}

export const PROFILES = [
  {profilename: 'consumption', nodearch: 'm3', power: 'dc', consumption: {period: 8244, average: 4, power: true, voltage: false, current: true}},
  {profilename: 'radio', nodearch: 'm3', power: 'dc', radio: {mode: 'rssi', channels: [11, 26], period: 1, num_per_channel: 0}},
  {profilename: 'a8_battery', nodearch: 'a8', power: 'battery'},
]

export const FIRMWARES = [
  {name: 'tutorial_m3', archi: 'm3', os: 'riot', type: 'userdefined', description: 'Shell of the M3 tutorial', filename: 'tutorial_m3.elf'},
  {name: 'lorawan_class_a', archi: 'st-lrwan1', os: 'riot', type: 'userdefined', description: 'LoRaWAN node', filename: 'lorawan.elf'},
  {name: 'iotlab-m3-default', archi: 'm3', os: 'riot', type: 'predefined', description: 'Default firmware of the M3', filename: 'iotlab-m3.elf'},
]

export const SSH_KEYS = ['ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIE2e5RtnH3i0yLq3p2r6s8wxkTn6C0cQz5yJm4t8b7Xc alice@laptop']

export const DESTINATIONS = [
  {name: 'influx', url: 'https://influx.example.org/api/v2/write?org=lab&bucket=iotlab', auth: 'token', secret_set: true},
]

export const GROUPS = [
  {name: 'admin', users: ['root']},
  {name: 'riot-course', users: []},
  {name: 'training', users: ['bob', 'alice']},
]

export const USERS = [
  {...USER, created: '2025-09-01T08:00:00Z'},
  {...USER, login: 'bob', firstName: 'Bob', lastName: 'Durand', email: 'bob@example.org', groups: [], created: '2026-01-15T08:00:00Z'},
]

// the routes of a user with a running experiment
export function userRoutes (user = USER) {
  return {
    'GET /user': user,
    'GET /experiments/total': {running: 1, upcoming: 1, terminated: 12},
    // the experiments in the states asked
    'GET /experiments': ({query}) => ({items: [RUNNING, SCHEDULED].filter(exp => (query.state || '').split(',').includes(exp.state))}),
    'GET /experiments/running': {items: [RUNNING]},
    'GET /experiments/123': EXPERIMENT,
    'GET /experiments/123/deployment': DEPLOYMENT,
    'GET /experiments/123/nodes': {items: NODES.filter(n => RUNNING_NODES.includes(n.network_address))},
    'GET /experiments/123/token': {token: 'experiment-token'},
    'GET /sites': {items: SITES},
    'GET /sites/details': {items: SITES_DETAILS},
    'GET /nodes': {items: NODES},
    'GET /nodes/ids': {items: NODES_IDS},
    // no site measured by the radio campaigns
    'GET /sites/:site/radio': {items: []},
    'GET /monitoring': PROFILES,
    'GET /firmwares': FIRMWARES,
    'GET /user/keys': {sshkeys: SSH_KEYS},
    'GET /user/streaming/destinations': DESTINATIONS,
    'GET /groups': GROUPS,
    'GET /drawgantt/nodes': {items: []},
    'GET /drawgantt/experiments': {items: []},
  }
}
