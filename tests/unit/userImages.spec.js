import { shallowMount, createLocalVue } from '@vue/test-utils'
import VueRouter from 'vue-router'
import Notifications from 'vue-notification'
import { canBootUserImage, checkImageName } from '@/assets/js/iotlab-utils'
import NewExperiment from '@/views/NewExperiment'
import ExperimentDetails from '@/views/ExperimentDetails'
import { iotlab } from '@/rest'

const IMAGE = 'docker.io/jdoe/orin-ros:1.0'
const ORIN = 'node-custom-8.devsaclay.iot-lab.info'

describe('Utility "canBootUserImage".', () => {
  it('open Linux archis booting a root filesystem image', () => {
    expect(canBootUserImage('jetson-orin:ampere')).toBe(true)
    expect(canBootUserImage('a8:at86rf231')).toBe(true)
    expect(canBootUserImage('rpi5')).toBe(true)
    expect(canBootUserImage('m3:at86rf231')).toBe(false)
    expect(canBootUserImage('custom:zigduino')).toBe(false)
  })
})

describe('Utility "checkImageName".', () => {
  it('OCI image references', () => {
    expect(checkImageName(IMAGE)).toBe(true)
    expect(checkImageName('jdoe/image')).toBe(true)
    expect(checkImageName('ghcr.io/jdoe/image:latest')).toBe(true)
    expect(checkImageName('localhost:5000/image:v1')).toBe(true)
    expect(checkImageName('jdoe/image@sha256:' + 'a'.repeat(64))).toBe(true)
  })
  it('invalid references', () => {
    expect(checkImageName(undefined)).toBe(false)
    expect(checkImageName('')).toBe(false)
    expect(checkImageName('JDoe/image')).toBe(false)
    expect(checkImageName('jdoe/image:1; reboot')).toBe(false)
    expect(checkImageName('--help')).toBe(false)
    expect(checkImageName('a/'.repeat(200) + 'b')).toBe(false)
  })
})

describe('NewExperiment.vue image associations', () => {
  const localVue = createLocalVue()
  localVue.use(VueRouter)
  localVue.use(Notifications)
  const router = new VueRouter()

  const mount = () => shallowMount(NewExperiment, {localVue, router})

  it('by node ids: network addresses of the group', () => {
    const wrapper = mount()
    wrapper.vm.mode = 'bynode'
    wrapper.vm.selectedNodeGroups = [
      {nodes: [{network_address: ORIN}], image: IMAGE},
      {nodes: [{network_address: 'm3-1.saclay.iot-lab.info'}], image: undefined},
    ]
    expect(wrapper.vm.imageAssociations).toEqual([{nodes: [ORIN], imagename: IMAGE}])
  })

  it('by properties: alias of the group', () => {
    const wrapper = mount()
    wrapper.vm.mode = 'byprop'
    wrapper.vm.selectedProps = [{prop: {alias: 1}, image: IMAGE}]
    expect(wrapper.vm.imageAssociations).toEqual([{nodes: [1], imagename: IMAGE}])
  })

  it('no image: null', () => {
    const wrapper = mount()
    wrapper.vm.selectedProps = [{prop: {alias: 1}, image: undefined}]
    expect(wrapper.vm.imageAssociations).toBe(null)
  })

  it('setImage checks the reference', () => {
    const wrapper = mount()
    wrapper.vm.$notify = jest.fn()
    const group = {imageInput: 'Not an image', image: undefined}
    wrapper.vm.setImage(group)
    expect(group.image).toBe(undefined)
    expect(wrapper.vm.$notify).toHaveBeenCalled()
    group.imageInput = IMAGE
    wrapper.vm.setImage(group)
    expect(group.image).toBe(IMAGE)
  })
})

describe('iotlab.submitExperiment image associations', () => {
  const submitted = async (args) => {
    let formData
    iotlab.api = {post: jest.fn((url, data) => { formData = data; return Promise.resolve({data: {id: 1}}) })}
    await iotlab.submitExperiment(args)
    return JSON.parse(formData.get('experiment.json'))
  }

  it('sent as the CLI does: associations.image', async () => {
    const exp = await submitted({type: 'physical', nodes: [ORIN], imageassociations: [{nodes: [ORIN], imagename: IMAGE}]})
    expect(exp.associations).toEqual({image: [{nodes: [ORIN], imagename: IMAGE}]})
  })

  it('no associations without image', async () => {
    const exp = await submitted({type: 'physical', nodes: [ORIN], imageassociations: null})
    expect(exp.associations).toBe(undefined)
  })
})

describe('ExperimentDetails.vue firmware or image of a node', () => {
  const localVue = createLocalVue()
  localVue.use(VueRouter)
  localVue.use(Notifications)
  const router = new VueRouter()
  const M3 = 'm3-1.saclay.iot-lab.info'

  const mount = () => {
    iotlab.getExperiment = jest.fn().mockResolvedValue({nodes: []})
    iotlab.getExperimentDeployment = jest.fn().mockResolvedValue({})
    iotlab.getExperimentNodes = jest.fn().mockResolvedValue([])
    const wrapper = shallowMount(ExperimentDetails, {localVue, router, propsData: {id: 1}})
    wrapper.vm.nodes = [
      {network_address: ORIN, archi: 'jetson-orin:ampere'},
      {network_address: M3, archi: 'm3:at86rf231'},
    ]
    return wrapper
  }

  it('image of the Linux nodes, firmware of the others', () => {
    const wrapper = mount()
    wrapper.vm.experiment = {nodes: [ORIN, M3], associations: {image: [{nodes: [ORIN], imagename: IMAGE}]}}
    expect(wrapper.vm.isLinuxNode(ORIN)).toBe(true)
    expect(wrapper.vm.isLinuxNode(M3)).toBe(false)
    expect(wrapper.vm.getImage(ORIN)).toBe(IMAGE)
    expect(wrapper.vm.firmwareColumnTitle).toBe('Firmware / Image')
  })

  it('no firmware flash on the Linux nodes', () => {
    const wrapper = mount()
    wrapper.vm.experiment = {nodes: [ORIN, M3]}
    expect(wrapper.vm.canFlash(ORIN)).toBe(false)
    expect(wrapper.vm.canFlash(M3)).toBe(true)
    expect(wrapper.vm.hasFlashableNodes).toBe(true)
    wrapper.vm.experiment = {nodes: [ORIN]}
    expect(wrapper.vm.hasFlashableNodes).toBe(false)
  })

  it('column title', () => {
    const wrapper = mount()
    wrapper.vm.experiment = {nodes: [ORIN]}
    expect(wrapper.vm.firmwareColumnTitle).toBe('Image')
    expect(wrapper.vm.getImage(ORIN)).toBe(undefined)
    wrapper.vm.experiment = {nodes: [M3]}
    expect(wrapper.vm.firmwareColumnTitle).toBe('Firmware')
  })

  it('alias nodes: archi of the alias', () => {
    const wrapper = mount()
    const alias = {alias: '1', nbnodes: 1, properties: {archi: 'jetson-orin:ampere', site: 'devsaclay'}}
    wrapper.vm.experiment = {type: 'alias', nodes: [alias], associations: {image: [{nodes: ['1'], imagename: IMAGE}]}}
    expect(wrapper.vm.isLinuxNode(alias)).toBe(true)
    expect(wrapper.vm.getImage(alias)).toBe(IMAGE)
  })
})
