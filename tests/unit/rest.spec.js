import axios from 'axios'
import { email, iotlab } from '@/rest'

const HOST = import.meta.env.VUE_APP_IOTLAB_HOST
const API_URL = `https://${HOST}/api/`
const DEFAULT_STATES = 'Terminated,Error,Running,Finishing,Resuming,toError,Waiting,Launching,Hold,toLaunch,toAckReservation,Suspended'

// client created at import, before the tests replace it
const initialApi = iotlab.api

// HTTP layer of the client: every request answers {data}
function useApi (data = {}) {
  const answer = () => Promise.resolve({data})
  const api = {
    get: vi.fn(answer),
    post: vi.fn(answer),
    put: vi.fn(answer),
    delete: vi.fn(answer),
    defaults: {auth: {username: 'alice', password: 'secret'}},
  }
  iotlab.api = api
  return api
}

// fields of a multipart body, files read as text
async function formFields (form) {
  const fields = {}
  for (const [name, value] of form.entries()) {
    fields[name] = typeof value === 'string' ? value : {file: value.name, type: value.type, content: await value.text()}
  }
  return fields
}

let api

beforeEach(() => {
  api = useApi()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('rest.js client', () => {
  it('starts on the API of the testbed with the stored credentials', () => {
    expect(initialApi.defaults.baseURL).toEqual(API_URL)
    expect(initialApi.defaults.auth).toEqual({})
  })

  it('creates the client of a user', () => {
    const instance = {}
    const create = vi.spyOn(axios, 'create').mockReturnValue(instance)
    iotlab.create('alice', 'secret')
    expect(create).toHaveBeenCalledWith({baseURL: API_URL, auth: {username: 'alice', password: 'secret'}})
    expect(iotlab.api).toBe(instance)
  })
})

describe('rest.js users', () => {
  it('signs up one user or several', async () => {
    await iotlab.signup({login: 'alice'})
    await iotlab.signup({login: 'student'}, 10)
    expect(api.post.mock.calls).toEqual([
      ['/users', {login: 'alice'}],
      ['/users?nbusers=10', {login: 'student'}],
    ])
  })

  it('activates an account and resets a password', async () => {
    await iotlab.activateAccount('abcd')
    await iotlab.resetPassword('alice@example.org')
    expect(api.post.mock.calls).toEqual([
      ['/users/activate/', {hash: 'abcd'}],
      ['/users/reset_password', {email: 'alice@example.org'}],
    ])
  })

  it('changes the password', async () => {
    await iotlab.changePassword('old', 'new', 'new')
    expect(api.put).toHaveBeenCalledWith('/user/password', {
      old_password: 'old',
      new_password: 'new',
      confirm_new_password: 'new',
    })
  })

  it('deletes the current user or another one', async () => {
    await iotlab.deleteUser()
    await iotlab.deleteUser('bob')
    expect(api.delete.mock.calls).toEqual([['/user'], ['/users/bob']])
  })

  it('manages the SSH keys', async () => {
    api = useApi({sshkeys: ['ssh-ed25519 AAAA']})
    expect(await iotlab.getSSHkeys()).toEqual(['ssh-ed25519 AAAA'])
    await iotlab.modifySSHkeys(['ssh-ed25519 BBBB'])
    await iotlab.deleteSSHkey(2)
    expect(api.get).toHaveBeenCalledWith('/user/keys')
    expect(api.post).toHaveBeenCalledWith('/user/keys', {sshkeys: ['ssh-ed25519 BBBB']})
    expect(api.delete).toHaveBeenCalledWith('/user/keys/2')
  })

  it('lists the users with the given filters only', async () => {
    api = useApi([{login: 'alice'}])
    expect(await iotlab.getUsers({status: 'active', search: 'ali'})).toEqual([{login: 'alice'}])
    await iotlab.getUsers({group: 'admin'})
    await iotlab.getUsers()
    expect(api.get.mock.calls).toEqual([
      ['/users', {params: {status: 'active', search: 'ali'}}],
      ['/users', {params: {group: 'admin'}}],
      ['/users', {params: {}}],
    ])
  })

  it('reads and writes the current user or another one', async () => {
    api = useApi({login: 'alice'})
    expect(await iotlab.getUserInfo()).toEqual({login: 'alice'})
    await iotlab.getUserInfo('bob')
    await iotlab.setUserInfo({city: 'Paris'})
    await iotlab.setUserInfo({city: 'Lille'}, 'bob')
    expect(api.get.mock.calls).toEqual([['/user'], ['/users/bob']])
    expect(api.put.mock.calls).toEqual([
      ['/user', {city: 'Paris'}],
      ['/users/bob', {city: 'Lille'}],
    ])
  })

  it('changes the status and the groups of a user', async () => {
    await iotlab.activateUser('bob')
    await iotlab.deactivateUser('bob')
    await iotlab.setUserGroups('bob', ['admin'])
    expect(api.put.mock.calls).toEqual([
      ['/users/bob', {status: 'active'}],
      ['/users/bob', {status: 'inactive'}],
      ['/users/bob', {groups: ['admin']}],
    ])
  })

  it('sends a mail to users', async () => {
    await iotlab.sendMail(['alice', 'bob'], 'Maintenance', 'Tomorrow')
    expect(api.post).toHaveBeenCalledWith('/users/email', {recipients: ['alice', 'bob'], subject: 'Maintenance', body: 'Tomorrow'})
  })

  it('manages the groups', async () => {
    api = useApi([{name: 'admin'}])
    expect(await iotlab.getUserGroups()).toEqual([{name: 'admin'}])
    await iotlab.createGroup('lab')
    await iotlab.deleteGroup('lab')
    expect(api.post).toHaveBeenCalledWith('/groups', {name: 'lab'})
    expect(api.delete).toHaveBeenCalledWith('/groups/lab')
  })
})

describe('rest.js experiments', () => {
  it('counts the experiments of the user, of another user or of all', async () => {
    api = useApi({running: 1})
    expect(await iotlab.getUserExperimentsCount()).toEqual({running: 1})
    await iotlab.getAllExperimentsCount('bob')
    await iotlab.getAllExperimentsCount()
    expect(api.get.mock.calls).toEqual([
      ['/experiments/total'],
      ['/experiments/total/users/bob'],
      ['/experiments/total/all'],
    ])
  })

  it('lists the experiments, at most 500 per request', async () => {
    api = useApi({items: [{id: 1}]})
    expect(await iotlab.getAllExperiments({user: '@self', limit: 1000, offset: 20})).toEqual([{id: 1}])
    await iotlab.getAllExperiments({user: 'bob', state: 'Running'})
    await iotlab.getAllExperiments()
    expect(api.get.mock.calls).toEqual([
      ['/experiments', {params: {state: DEFAULT_STATES, limit: 500, offset: 20}}],
      ['/experiments/users/bob', {params: {state: 'Running'}}],
      ['/experiments/all', {params: {state: DEFAULT_STATES}}],
    ])
  })

  it('reads an experiment, its archive, deployment, nodes and token', async () => {
    api = useApi({id: 42, items: ['m3-1'], token: 'abcd'})
    await iotlab.getExperiment(42)
    await iotlab.getExperimentArchive(42)
    await iotlab.getExperimentDeployment(42)
    expect(await iotlab.getExperimentNodes(42)).toEqual(['m3-1'])
    expect(await iotlab.getExperimentToken(42)).toEqual('abcd')
    expect(await iotlab.getRunningExperiments()).toEqual(['m3-1'])
    expect(api.get.mock.calls).toEqual([
      ['/experiments/42'],
      ['/experiments/42/data', {responseType: 'arraybuffer'}],
      ['/experiments/42/deployment'],
      ['/experiments/42/nodes'],
      ['/experiments/42/token'],
      ['/experiments/running'],
    ])
  })

  it('stops and reloads an experiment, sends commands to its nodes', async () => {
    const nodes = ['m3-1.grenoble.iot-lab.info']
    await iotlab.stopExperiment(42)
    await iotlab.reloadExperiment(42)
    await iotlab.sendNodesCommand(42, 'reset', nodes)
    await iotlab.flashResourcesFirmware(42, nodes, 'tutorial')
    await iotlab.updateMonitoring(42, nodes, 'consumption')
    expect(api.delete).toHaveBeenCalledWith('/experiments/42')
    expect(api.post.mock.calls).toEqual([
      ['/experiments/42/reload', {}],
      ['/experiments/42/nodes/reset', nodes],
      ['/experiments/42/nodes/flash/tutorial', nodes],
      ['/experiments/42/nodes/monitoring/consumption', nodes],
    ])
  })

  it('submits an experiment, each uploaded firmware attached once', async () => {
    const nodes = ['m3-1.grenoble.iot-lab.info', 'm3-2.grenoble.iot-lab.info', 'm3-3.grenoble.iot-lab.info']
    const firmwareassociations = [
      {firmwarename: 'tutorial.elf', nodes: [nodes[0]]},
      {firmwarename: 'tutorial.elf', nodes: [nodes[1]]},
      {firmwarename: 'stored', nodes: [nodes[2]]},
    ]
    const profileassociations = [{profilename: 'consumption', nodes}]
    api = useApi({id: 42})
    expect(await iotlab.submitExperiment({
      type: 'physical',
      name: 'test',
      duration: 20,
      nodes,
      firmwareassociations,
      firmwares: {'tutorial.elf': 'ELF'},
      profileassociations,
    })).toEqual({id: 42})
    const [path, form] = api.post.mock.calls[0]
    expect(path).toEqual('/experiments')
    const fields = await formFields(form)
    expect(JSON.parse(fields['experiment.json'])).toEqual({
      type: 'physical', name: 'test', duration: 20, nodes, firmwareassociations, profileassociations,
    })
    expect(fields['tutorial.elf']).toEqual({file: 'tutorial.elf', type: 'application/octet-stream', content: 'ELF'})
    expect(Object.keys(fields)).toEqual(['experiment.json', 'tutorial.elf'])
  })

  it('submits the open Linux images of the user as associations', async () => {
    const imageassociations = [{imagename: 'my-image', nodes: ['rpi3-1.grenoble.iot-lab.info']}]
    await iotlab.submitExperiment({type: 'physical', nodes: [], imageassociations})
    const experiment = JSON.parse((await formFields(api.post.mock.calls[0][1]))['experiment.json'])
    expect(experiment.associations).toEqual({image: imageassociations})
  })

  it('checks and flashes firmwares', async () => {
    const nodes = ['m3-1.grenoble.iot-lab.info']
    await iotlab.checkFirmware('ELF')
    await iotlab.flashFirmware(42, nodes, 'ELF')
    await iotlab.flashBinaryFirmware(42, nodes, 'BIN', '0x08000000')
    const paths = api.post.mock.calls.map(call => call[0])
    expect(paths).toEqual(['/firmwares/checker', '/experiments/42/nodes/flash', '/experiments/42/nodes/flash/binary'])
    const [checker, flash, binary] = await Promise.all(api.post.mock.calls.map(call => formFields(call[1])))
    expect(checker).toEqual({'firmware.bin': 'ELF'})
    expect(JSON.parse(flash['experiment42.json'])).toEqual(nodes)
    expect(flash['firmware.bin']).toEqual({file: 'firmware.bin', type: 'application/octet-stream', content: 'ELF'})
    expect(JSON.parse(binary['experiment42.json'])).toEqual({nodes, offset: '0x08000000'})
    expect(binary['firmware.bin'].content).toEqual('BIN')
  })
})

describe('rest.js statistics', () => {
  it('gets and rebuilds the usage summary', async () => {
    api = useApi({version: 1})
    expect(await iotlab.getStatisticsSummary()).toEqual({version: 1})
    await iotlab.updateStatisticsSummary()
    expect(api.get).toHaveBeenCalledWith('/statistics/summary')
    expect(api.put).toHaveBeenCalledWith('/statistics/summary', null, {timeout: 600000})
  })
})

describe('rest.js testbed', () => {
  it('reads the sites and the nodes', async () => {
    api = useApi({items: ['grenoble']})
    expect(await iotlab.getSites()).toEqual(['grenoble'])
    await iotlab.getSitesDetails()
    await iotlab.getNodes()
    await iotlab.getNodesIds()
    expect(api.get.mock.calls).toEqual([['/sites'], ['/sites/details'], ['/nodes'], ['/nodes/ids']])
  })

  it('reads the drawgantt of a period', async () => {
    const start = new Date('2026-11-01T00:00:00Z')
    const stop = new Date('2026-11-02T00:00:00Z')
    await iotlab.getDrawganttNodes(start, stop)
    await iotlab.getDrawganttExperiments(start, stop)
    expect(api.get.mock.calls).toEqual([
      ['/drawgantt/nodes?start=2026-11-01T00:00:00.000Z&stop=2026-11-02T00:00:00.000Z'],
      ['/drawgantt/experiments?start=2026-11-01T00:00:00.000Z&stop=2026-11-02T00:00:00.000Z'],
    ])
  })

  it('reloads the node properties', async () => {
    await iotlab.updateNodesProperties()
    expect(api.put).toHaveBeenCalledWith('/nodes')
  })
})

describe('rest.js stores', () => {
  it('manages the monitoring profiles', async () => {
    const profile = {profilename: 'consumption'}
    await iotlab.getMonitoringProfiles()
    await iotlab.getMonitoringProfile('consumption')
    await iotlab.updateMonitoringProfile('consumption', profile)
    await iotlab.createMonitoringProfile(profile)
    await iotlab.deleteMonitoringProfile('consumption')
    expect(api.get.mock.calls).toEqual([['/monitoring'], ['/monitoring/consumption']])
    expect(api.put).toHaveBeenCalledWith('/monitoring/consumption', profile)
    expect(api.post).toHaveBeenCalledWith('/monitoring', profile)
    expect(api.delete).toHaveBeenCalledWith('/monitoring/consumption')
  })

  it('manages the streaming destinations', async () => {
    const destination = {name: 'influx', url: 'https://influx.example.org/write', auth: 'none'}
    api = useApi([destination])
    expect(await iotlab.getStreamingDestinations()).toEqual([destination])
    await iotlab.createStreamingDestination(destination)
    await iotlab.updateStreamingDestination('influx', destination)
    await iotlab.deleteStreamingDestination('influx')
    expect(api.get).toHaveBeenCalledWith('/user/streaming/destinations')
    expect(api.post).toHaveBeenCalledWith('/user/streaming/destinations', destination)
    expect(api.put).toHaveBeenCalledWith('/user/streaming/destinations/influx', destination)
    expect(api.delete).toHaveBeenCalledWith('/user/streaming/destinations/influx')
  })

  it('tests a streaming destination through the ingest proxy', async () => {
    const streaming = {post: vi.fn().mockResolvedValue({data: {ok: true}})}
    const create = vi.spyOn(axios, 'create').mockReturnValue(streaming)
    expect(await iotlab.testStreamingDestination('influx')).toEqual({ok: true})
    expect(create).toHaveBeenCalledWith({baseURL: `https://${HOST}/streaming/`, auth: {username: 'alice', password: 'secret'}})
    expect(streaming.post).toHaveBeenCalledWith('/destinations/influx/test')
  })

  it('manages the firmwares', async () => {
    const firmware = {name: 'tutorial', archi: 'm3'}
    await iotlab.getFirmwares()
    await iotlab.getFirmware('tutorial')
    await iotlab.getFirmwareFile('tutorial')
    await iotlab.updateFirmware('tutorial', firmware)
    await iotlab.updateFirmware('tutorial', firmware, 'ELF')
    await iotlab.createFirmware(firmware, 'ELF')
    await iotlab.deleteFirmware('tutorial')
    expect(api.get.mock.calls).toEqual([
      ['/firmwares'],
      ['/firmwares/tutorial'],
      ['/firmwares/tutorial/file', {responseType: 'arraybuffer'}],
    ])
    const [metadataOnly, withFile] = await Promise.all(api.put.mock.calls.map(call => formFields(call[1])))
    expect(api.put.mock.calls.map(call => call[0])).toEqual(['/firmwares/tutorial', '/firmwares/tutorial'])
    expect(metadataOnly).toEqual({'firmware.json': JSON.stringify(firmware)})
    expect(withFile['firmware.bin'].content).toEqual('ELF')
    const [path, form] = api.post.mock.calls[0]
    expect(path).toEqual('/firmwares')
    expect(Object.keys(await formFields(form))).toEqual(['firmware.json', 'firmware.bin'])
    expect(api.delete).toHaveBeenCalledWith('/firmwares/tutorial')
  })
})

describe('rest.js disposable emails', () => {
  it('asks debounce.io if an address is disposable', async () => {
    const get = vi.spyOn(axios, 'get').mockResolvedValue({data: {disposable: 'true'}})
    expect(await email.getDebounceEmail('alice@example.org')).toEqual('true')
    expect(get).toHaveBeenCalledWith('https://disposable.debounce.io/?email=alice@example.org')
  })
})

describe('rest.js radio links', () => {
  const SUMMARY = {
    site: 'saclay',
    radio: 'ieee802154',
    measure: '20261106T220012Z',
    date: '2026-11-06T22:00:12Z',
    oldest: '2026-11-06T22:00:12Z',
    channels: [11, 26],
    powers: [-17, 3],
    default: {channel: 26, power: 3},
    candidates: 4,
    measured: 4,
    links: 24,
  }

  it('reads the radios measured on a site', async () => {
    api = useApi({items: [SUMMARY]})
    expect(await iotlab.getRadio('saclay')).toEqual([SUMMARY])
    expect(api.get.mock.calls).toEqual([['/sites/saclay/radio']])
  })

  it('reads the links of a configuration and the neighbors of its nodes', async () => {
    const links = {site: 'saclay', radio: 'ieee802154', configuration: {channel: 26, power: 3}, nodes: [], items: [], truncated: false}
    api = useApi(links)
    expect(await iotlab.getRadioLinks('saclay', 'ieee802154', {channel: 26, power: 3, node: 'm3-1'})).toEqual(links)
    await iotlab.getRadioNeighbors('saclay', 'ieee802154', {channel: 26, power: 3, min_prr: 0.5})
    expect(api.get.mock.calls).toEqual([
      ['/sites/saclay/radio/ieee802154/links', {params: {channel: 26, power: 3, node: 'm3-1'}}],
      ['/sites/saclay/radio/ieee802154/neighbors', {params: {channel: 26, power: 3, min_prr: 0.5}}],
    ])
  })
})
