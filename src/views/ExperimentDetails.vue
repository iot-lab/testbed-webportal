<template>
  <div class="container mt-3">
    <h2>
      Experiment <span class="text-muted">{{experiment.name}} <small>#{{id}}</small></span>
    </h2>
    <ul class="list-unstyled">
      <li>User <b>{{experiment.user}}</b></li>
      <!-- <li v-if="experiment.name">Name <b>{{experiment.name}}</b></li> -->
      <li>Submitted <b>{{experiment.submission_date | formatDateTimeSec}}</b></li>
      <li v-if="experiment.state === 'Waiting'">Scheduled <b>{{experiment.scheduled_date | formatDateTimeSec}}</b></li>
      <li v-if="experiment.state !== 'Waiting'">Started <b>{{experiment.start_date | formatDateTimeSec}}</b></li>
      <li v-if="experiment.stop_date !== '1970-01-01T00:00:00Z'">Stopped <b>{{experiment.stop_date | formatDateTimeSec}}</b></li>
      <li v-if="experiment.state !== 'Running'">
        Duration <b>{{experiment.submitted_duration | humanizeDuration}}</b>
        <span class="ms-1" v-if="experiment.effective_duration && experiment.effective_duration < experiment.submitted_duration">(stopped after {{experiment.effective_duration | humanizeDuration}})</span>
      </li>
      <li v-if="experiment.state === 'Running'">
        Duration
        <div class="d-inline-block px-3 durationProgress" :style="`text-align: center; --progress: ${experimentProgress}%`" :title="showRemaining">
          {{expDuration | humanizeDuration}}
          <small class="text-body">({{experimentProgress}}%)</small>
        </div>
        of <b>{{experiment.submitted_duration | humanizeDuration}}</b>
      </li>
      <li>Nodes <b>{{experiment.nb_nodes}}</b></li>
      <li>State <span class="badge" :class="experiment.state | stateBadgeClass">{{experiment.state}}</span></li>
    </ul>
    <template v-if="experiment.user === currentUser">
      <a href="" class="btn btn-sm btn-outline-danger mb-3 me-1" @click.prevent="stopExperiment(id)"
        v-if="states.stoppable.includes(experiment.state)">
        <template v-if="experiment.state === 'Running'">
          <i class="fa fa-stop-circle"></i> Stop
        </template>
        <template v-else>
          <i class="fa fa-ban"></i> Cancel
        </template>
      </a>
      <a href="" class="btn btn-sm btn-outline-secondary mb-3 me-1" @click.prevent="reloadExperiment(id)"
        v-if="states.completed.includes(experiment.state)">
        <i class="fa fa-refresh"></i> Restart
      </a>
      <!-- <a href="" class="btn btn-sm btn-outline-secondary mb-3" @click.prevent="this.alert('todo')">
        <i class="fa fa-clone"></i> Clone
      </a> -->
      <a href="" class="btn btn-sm btn-outline-secondary mb-3" @click.prevent="downloadExperiment(id)">
        <i class="fa fa-download"></i> Download
      </a>
      <div v-if="showNodesCommands" class="float-end">
        <button class="btn btn-light btn-sm dropdown-toggle cursor disabled" type="button" data-bs-toggle="popover" v-show="selectedNodes.length === 0" data-bs-placement="right"
          data-bs-content="<i class='fa fa-fw fa-lg fa-exclamation-circle text-warning'></i> Select nodes first">
          <i class="fa fa-wrench text-body"></i> Actions on selected nodes
        </button>
        <div class="dropdown" v-show="selectedNodes.length">
          <button class="btn btn-light btn-sm dropdown-toggle cursor" type="button" id="actionMenuBtn" data-bs-toggle="dropdown" aria-haspopup="true" aria-expanded="false">
            <i class="fa fa-wrench text-body"></i> Actions on {{selectedNodes.length | pluralize('node')}}
          </button>
          <div class="dropdown-menu" aria-labelledby="actionMenuBtn">
            <a class="dropdown-item" href="#" @click.prevent="sendCmd('start')"><i class="fa fa-fw fa-play"></i> Start</a>
            <a class="dropdown-item" href="#" @click.prevent="sendCmd('stop')"><i class="fa fa-fw fa-power-off"></i> Stop</a>
            <a class="dropdown-item" href="#" @click.prevent="sendCmd('reset')"><i class="fa fa-fw fa-refresh"></i> Reset</a>
            <li class="dropdown-divider"></li>
            <!-- <a class="dropdown-item" href="#" @click.prevent="sendCmd('flash-idle')"><i class="fa fa-fw fa-eraser"></i> Flash idle firmware</a> -->
            <a v-if="hasFlashableNodes" class="dropdown-item" href="#" data-bs-toggle="modal" data-bs-target=".firmware-modal"><i class="fa fa-fw fa-microchip"></i> Flash firmware</a>
            <!-- <li class="dropdown-divider"></li> -->
            <!-- <a class="dropdown-item" href="#" @click.prevent="sendCmd('debug-start')"><i class="fa fa-fw fa-step-forward"></i> Start debug</a> -->
            <!-- <a class="dropdown-item" href="#" @click.prevent="sendCmd('debug-stop')"><i class="fa fa-fw fa-stop"></i> Stop debug</a> -->
            <li class="dropdown-divider"></li>
            <a class="dropdown-item" href="#" data-bs-toggle="modal" data-bs-target=".monitoring-modal"><i class="fa fa-fw fa-thermometer"></i> Update monitoring</a>
          </div>
        </div>
      </div>
    </template>

    <table class="table table-striped table-sm">
      <thead>
        <tr>
          <th>Nodes</th>
          <th>UID</th>
          <th>{{firmwareColumnTitle}}</th>
          <th>Monitoring</th>
          <th class="text-center">Deployment</th>
          <th width="50px" v-if="showNodesCommands" class="text-center">Actions</th>
          <th width="15px" v-if="showNodesCommands">
            <input type="checkbox" @change="toggleSelectedNodes" v-model="allSelected">
          </th>
        </tr>
      </thead>
      <tbody>
        <template v-for="node in experiment.nodes">
          <tr>
            <td v-html="nodeOrAlias(node)" @click="toggleNodeSelected(node)" :class="{'cursor': showNodesCommands}"></td>
            <td>{{getUid(node)}}</td>
            <td v-if="isLinuxNode(node)">
              <span v-if="getImage(node)">{{getImage(node)}}</span>
              <span v-else class="text-muted">default image</span>
            </td>
            <td v-else v-html="$options.filters.md5Tag(getFirmware(node))"></td>
            <td>{{getMonitoring(node)}}</td>
            <td class="text-center">
              <i v-if="getDeploymentStatus(node)" class="fa fa-fw" :class="deploymentIcons[getDeploymentStatus(node)]"
                 role="img" :aria-label="getDeploymentStatus(node)" v-tooltip:top="getDeploymentStatus(node)"></i>
            </td>
            <td v-if="showNodesCommands">
              <div class="btn-group" role="group" aria-label="Node actions" >
                <button class="btn btn-sm border-0 btn-outline-dark" v-tooltip:top="'Start'" :disabled="getDeploymentStatus(node) === 'Error'" @click="currentNode = node; sendCmd('start')">
                  <i class="fa fa-fw fa-play"></i>
                </button>
                <button class="btn btn-sm border-0 btn-outline-dark" v-tooltip:top="'Stop'" :disabled="getDeploymentStatus(node) === 'Error'" @click="currentNode = node; sendCmd('stop')">
                  <i class="fa fa-fw fa-power-off"></i>
                </button>
                <button v-if="canReset(node)" class="btn btn-sm border-0 btn-outline-dark" v-tooltip:top="'Reset'" :disabled="getDeploymentStatus(node) === 'Error'" @click="currentNode = node; sendCmd('reset')">
                  <i class="fa fa-fw fa-refresh"></i>
                </button>
                <button v-if="canFlash(node)" class="btn btn-sm border-0 btn-outline-dark" v-tooltip:top="'Flash firmware'" data-bs-toggle="modal" data-bs-target=".firmware-modal" :disabled="getDeploymentStatus(node) === 'Error'" @click="currentNode = node">
                  <i class="fa fa-fw fa-microchip"></i>
                </button>
                <button v-if="hasProfile(node)" class="btn btn-sm border-0 btn-outline-dark" v-tooltip:top="'Update monitoring'" data-bs-toggle="modal" data-bs-target=".monitoring-modal" :disabled="getDeploymentStatus(node) === 'Error'" @click="currentNode = node">
                  <i class="fa fa-fw fa-thermometer"></i>
                </button>
                <!-- <button class="btn btn-sm border-0 btn-outline-dark" data-bs-toggle="button" aria-pressed="false" v-tooltip:top="'Open Terminal'" @click="toggleTerminal(node)"> -->
                <button v-if="hasSerial(node)" class="btn btn-sm border-0 btn-outline-dark" v-tooltip:top="'Open Terminal'" :disabled="getDeploymentStatus(node) === 'Error'" @click="toggleTerminal(node)">
                  <i class="fa fa-fw fa-terminal"></i>
                </button>
                <button v-if="hasShell(node)" class="btn btn-sm border-0 btn-outline-dark" v-tooltip:top="'Open Shell'" :disabled="getDeploymentStatus(node) === 'Error'" @click="toggleTerminal(node, 'shell')">
                  <i class="fa fa-fw fa-code"></i>
                </button>
                <button v-if="hasSniffer(node)" class="btn btn-sm border-0 btn-outline-dark" v-tooltip:top="'Radio sniffer'" :disabled="getDeploymentStatus(node) === 'Error'" @click="toggleSniffer(node)">
                  <i class="fa fa-fw fa-rss"></i>
                </button>
                <button v-if="hasCamera(node)" class="btn btn-sm border-0 btn-outline-dark" data-bs-toggle="button" aria-pressed="false" :disabled="getDeploymentStatus(node) === 'Error'" @click="toggleCamera(node)">
                  <i class="fa fa-fw fa-video-camera" v-tooltip:top="'Video'"></i>
                </button>
              </div>
            </td>
            <td v-if="showNodesCommands">
              <input type="checkbox" :value="node" v-model="selectedNodes" :disabled="getDeploymentStatus(node) === 'Error'" @click="testAllChecked">
            </td>
          </tr>
          <tr>
            <td colspan="7" class="p-0">
              <div class="d-flex align-items-center justify-content-between bg-secondary">
                <terminal :ref="`term_${node}`" :cols="80" :rows="20" :node="node" :expId="id" :user="currentUser" :token="token" style="flex-grow: 1"></terminal>
                <img class="camera" v-if="hasCamera(node)" v-show="(token !== undefined) && cameraVisible(node)" :src="cameraUrl(node)" align="right">
              </div>
              <div class="bg-secondary">
                <sniffer-panel v-if="showNodesCommands && hasSniffer(node)" :ref="`sniffer_${node}`" :node="node" :expId="id" :user="currentUser" :token="token"></sniffer-panel>
              </div>
            </td>
          </tr>
        </template>
      </tbody>
    </table>

    <div class="modal fade firmware-modal" tabindex="-1" role="dialog" aria-labelledby="firmwareModal" aria-hidden="true">
      <div class="modal-dialog modal-lg">
        <div class="modal-content">
          <div class="modal-header bg-body-tertiary">
            <h5 class="modal-title">Select firmware</h5>
            <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
          </div>
          <div class="modal-body py-4">
            <input type="file" id="file" ref="firmwareFile" class="form-control" @change="changeFirmwareFile('firmwareFile')">
            <hr>
            <firmware-list :archi="selectedArchis.concat([undefined])" :select="true" @select="fw => flashResourcesFirmware(fw)"></firmware-list>
          </div>
          <div class="modal-footer dborder-0 dbg-light">
            <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Close</button>
            <button type="button" class="btn btn-primary" @click.prevent="flashFirmware('firmwareFile')">Flash</button>
          </div>
        </div>
      </div>
    </div>

    <div class="modal fade monitoring-modal" tabindex="-1" role="dialog" aria-labelledby="monitoringModal" aria-hidden="true">
      <div class="modal-dialog">
        <div class="modal-content">
          <div class="modal-header bg-body-tertiary">
            <h5 class="modal-title">Select monitoring</h5>
            <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
          </div>
          <div class="modal-body py-4">
            <monitoring-list :archi="selectedArchis[0]" :select="true" @select="profile => updateMonitoring(profile)"></monitoring-list>
          </div>
          <div class="modal-footer dborder-0 dbg-light">
            <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Close</button>
          </div>
        </div>
      </div>
    </div>

  </div> <!-- container -->
</template>

<script>
import Terminal from '@/components/Terminal'
import SnifferPanel from '@/components/SnifferPanel'
import MonitoringList from '@/components/MonitoringList'
import FirmwareList from '@/components/FirmwareList'
import { iotlab } from '@/rest'
import { auth } from '@/auth'
import { canBootUserImage, experimentStates, extractArchiFromAddress } from '@/assets/js/iotlab-utils'
import { capitalize, pluralize, downloadAsFile } from '@/utils'
import $ from 'jquery'

var polling = true

// Deployment status of a node: icon and color, the status in the tooltip
const deploymentIcons = {
  Success: 'fa-check text-success',
  Error: 'fa-xmark text-danger',
  Unknown: 'fa-question text-body-secondary',
}

export default {
  name: 'ExperimentDetails',

  components: {
    Terminal,
    SnifferPanel,
    MonitoringList,
    FirmwareList,
  },

  props: {
    id: {
      type: [Number, String],
    },
  },

  data () {
    return {
      deploymentIcons,
      experiment: {name: undefined},
      deploymentStatus: undefined,
      states: experimentStates,
      selectedNodes: [],
      nodes: [],
      nodesCameraState: {},
      token: undefined,
      allSelected: false,
      firmwareFile: undefined,
      firmwareIsBinary: false,
      firmwareBinaryOffset: '0x0',
      firmware: undefined,
      currentUser: auth.username,
      currentNode: undefined,
      // monitoring profiles of the user, to find the nodes in sniffer mode
      profiles: [],
    }
  },

  computed: {
    // open Linux images of the user (associations.image of the experiment);
    // why a node booted its default image: .senslab/<id>/log/user-image.log
    hasImages () {
      return Boolean(this.experiment.associations && this.experiment.associations.image &&
        this.experiment.associations.image.length)
    },
    // Linux nodes boot an image (the user one or their default one), the
    // others are flashed with a firmware
    hasFlashableNodes () {
      return (this.experiment.nodes || []).some(node => typeof node === 'string' && this.canFlash(node))
    },
    firmwareColumnTitle () {
      const linux = (this.experiment.nodes || []).map(node => this.isLinuxNode(node))
      if (linux.length && linux.every(Boolean)) return 'Image'
      if (linux.some(Boolean)) return 'Firmware / Image'
      return 'Firmware'
    },
    deployedNodes () {
      return this.experiment.nodes.filter(node => this.getDeploymentStatus(node) === 'Success')
    },
    startDate () {
      return [this.experiment.start_date, this.experiment.scheduled_date, this.experiment.submission_date].find(date => date !== '1970-01-01T00:00:00Z')
    },
    showNodesCommands () {
      return this.experiment.state === 'Running' && this.experiment.user === this.currentUser
    },
    expDuration () {
      return this.experiment.effective_duration || '0'
    },
    showRemaining () {
      return `remaining ${this.$options.filters.humanizeDuration(this.experiment.submitted_duration - this.experiment.effective_duration)}`
    },
    experimentProgress () {
      // Gives the percentage of progress
      return Math.min(100, Math.round(100 * this.experiment.effective_duration / this.experiment.submitted_duration))
    },
    selectedArchis () {
      let nodes = this.currentNode ? [this.currentNode] : this.selectedNodes
      return [...new Set(nodes.map(node => extractArchiFromAddress(node)))] // remove duplicates from archi list using a set
    },
  },

  watch: {
    showNodesCommands (running) {
      if (running) return
      // the sniffer panels leave the page with the commands
      Object.keys(this.$refs).filter(ref => ref.startsWith('term_')).forEach(ref => {
        let term = this.$refs[ref][0]
        if (term && term.attached) {
          term.disconnect()
          term.detach()
        }
      })
    },
  },

  async created () {
    await this.getExperiment(this.id)
    this.profiles = (await iotlab.getMonitoringProfiles().catch(() => [])) || []
    this.$nextTick(function () {
      $('[data-bs-toggle="popover"]').popover({
        trigger: 'focus',
        html: true,
      })
    })
  },

  beforeRouteUpdate (to, from, next) {
    // called when the route that renders this component has changed,
    // but this component is reused in the new route.
    // For example, for a route with dynamic params `/foo/:id`, when we
    // navigate between `/foo/1` and `/foo/2`, the same `Foo` component instance
    // will be reused, and this hook will be called when that happens.
    this.getExperiment(to.params.id)
  },

  beforeRouteLeave (to, from, next) {
    // the modals left by a link (new firmware, new profile) closed by
    // Bootstrap: it removes their backdrop and gives the page back its
    // scroll, which Bootstrap 5 locks with styles of the body
    $('.modal.show').modal('hide')
    next()
  },

  destroyed () {
    polling = clearTimeout(polling)
  },

  methods: {
    async getExperiment (id = this.id) {
      try {
        this.experiment = await iotlab.getExperiment(id)

        if (this.nodes.length === 0 && this.experiment.type !== 'alias') {
          this.nodes = await iotlab.getExperimentNodes(id)
        }

        // poll for experiment update
        if (polling && ['Launching', 'Finishing'].includes(this.experiment.state)) {
          polling = setTimeout(this.getExperiment, 3000) // fast poll
        } else if (experimentStates.scheduled.includes(this.experiment.state)) {
          polling = setTimeout(this.getExperiment, 10000) // slow poll
        }

        if (!this.deploymentStatus && !['Waiting', 'toLaunch', 'Launching'].includes(this.experiment.state)) {
          this.deploymentStatus = await iotlab.getExperimentDeployment(id)
        }

        if (!this.token && this.experiment.state === 'Running') {
          this.token = await iotlab.getExperimentToken(id)
        }
        if (['Finishing', 'Terminated', 'Stopped'].includes(this.experiment.state)) {
          this.token = undefined
        }
      } catch (err) {
        this.$notify({ text: err.message, type: 'error' })
      }
    },
    canFlash (node) {
      // the Linux nodes boot an image, no firmware to flash
      return !(node.startsWith('a8-') || node.startsWith('rtl-sdr-') ||
               node.startsWith('pycom-') || node.startsWith('lora-gw-') ||
               node.startsWith('rpi3-') || this.isLinuxNode(node))
    },
    canReset (node) {
      return !(node.startsWith('a8-') || node.startsWith('rtl-sdr-') ||
               node.startsWith('lora-gw-') || node.startsWith('rpi3-'))
    },
    hasProfile (node) {
      return !(node.startsWith('rtl-sdr-') || node.startsWith('lora-gw-'))
    },
    hasSniffer (node) {
      let name = this.getMonitoring(node)
      let profile = (this.experiment.profiles || {})[name] || this.profiles.find(p => p.profilename === name)
      return !!profile && !!profile.radio && profile.radio.mode === 'sniffer'
    },
    hasShell (node) {
      // nodes with an open Linux, see iot-lab-websocket
      return ['a8-', 'rpi3-', 'rpi4-', 'rpi5-', 'jetson-', 'node-'].some(prefix => node.startsWith(prefix))
    },
    hasSerial (node) {
      return !(node.startsWith('a8-') || node.startsWith('rtl-sdr-') ||
               node.startsWith('lora-gw-') || node.startsWith('rpi3-'))
    },
    nodeOrAlias (node) {
      if (typeof node === 'string') return node
      // else it's an alias
      return `<span class="badge text-bg-info">${this.$options.filters.formatArchiRadio(node.properties.archi)} ${node.properties.mobile ? '(mobile)' : ''} @ ${node.properties.site}</span> x ${node.nbnodes} `
    },
    getUid (node) {
      let n = this.nodes.find((n) => n.network_address === node)
      return n ? n.uid : ''
    },
    nodeArchi (node) {
      if (typeof node !== 'string') return (node.properties && node.properties.archi) || ''
      let n = this.nodes.find(n => n.network_address === node)
      return n ? n.archi : ''
    },
    isLinuxNode (node) {
      return canBootUserImage(this.nodeArchi(node))
    },
    getImage (node) {
      if (!this.hasImages) return
      return this.experiment.associations.image.reduce((acc, asso) => (asso.nodes.some(n => n === (node.alias || node)) ? asso.imagename : acc), '')
    },
    getFirmware (node) {
      if (!this.experiment.firmwareassociations) return
      return this.experiment.firmwareassociations.reduce((acc, asso) => (asso.nodes.some(n => n === (node.alias || node)) ? asso.firmwarename : acc), '')
    },
    getMonitoring (node) {
      if (!this.experiment.profileassociations) return
      return this.experiment.profileassociations.reduce((acc, asso) => (asso.nodes.some(n => n === (node.alias || node)) ? asso.profilename : acc), '')
    },
    getDeploymentStatus (node) {
      if (this.deploymentStatus === undefined) return ''
      if ((this.deploymentStatus['0'] || []).includes(node)) return 'Success'
      if ((this.deploymentStatus['1'] || []).includes(node)) return 'Error'
      return 'Unknown'
    },
    async stopExperiment (id) {
      if (!confirm('Cancel this experiment?')) return
      try {
        await iotlab.stopExperiment(id)
        this.$notify({ text: `Experiment ${id} stopping`, type: 'success' })
        // the terminals and sniffer panels close with the new state
        clearTimeout(polling)
        this.getExperiment()
      } catch (err) {
        this.$notify({ text: err.message, type: 'error' })
      }
    },
    async reloadExperiment (id) {
      try {
        let newExp = await iotlab.reloadExperiment(id)
        this.$notify({ text: `Experiment ${newExp.id} submitted`, type: 'success' })
        this.$router.push({ name: 'dashboard' })
      } catch (err) {
        this.$notify({ text: err.message, type: 'error' })
      }
    },
    async downloadExperiment (id) {
      try {
        downloadAsFile(`experiment_${id}.tar.gz`, await iotlab.getExperimentArchive(id), 'application/gzip')
      } catch (err) {
        this.$notify({text: err.response.data.message || 'Failed to download archive', type: 'error'})
      }
    },
    toggleSelectedNodes () {
      if (this.selectedNodes.length === this.deployedNodes.length) {
        this.selectedNodes = []
      } else {
        this.selectedNodes = this.deployedNodes
      }
    },
    testAllChecked () {
      this.$nextTick(function () {
        this.allSelected = this.selectedNodes.length === this.deployedNodes.length
      })
    },
    toggleNodeSelected (node) {
      if (this.getDeploymentStatus(node) === 'Error') return
      if (this.selectedNodes.includes(node)) {
        this.selectedNodes = this.selectedNodes.filter(n => n !== node)
      } else {
        this.selectedNodes.push(node)
      }
      this.testAllChecked()
    },

    async sendCmd (cmd) {
      let selectedNodes = this.currentNode ? [this.currentNode] : this.selectedNodes
      delete this.currentNode

      if (selectedNodes.length === 0) {
        this.$notify({ text: `Select some nodes first`, type: 'warning' })
        return
      }

      let nodes = await iotlab.sendNodesCommand(this.id, cmd, selectedNodes).catch(err => {
        this.$notify({ text: err.response.data.message, type: 'error' })
      })
      let validNodes = Object.values(nodes).reduce((a, b) => a.concat(b))
      let invalidNodes = selectedNodes.filter(n => !validNodes.includes(n))

      if (invalidNodes.length > 0) {
        this.$notify({
          text: `${capitalize(cmd)} not supported on ${pluralize(invalidNodes.length, 'node')}:<br><br>` + invalidNodes.join('<br>'),
          type: 'warning',
          duration: 6000,
        })
      }
      if (nodes['1'] && nodes['1'].length > 0) {
        this.$notify({
          text: `${capitalize(cmd)} failed on ${pluralize(nodes['1'].length, 'node')}:<br><br>` + nodes['1'].join('<br>'),
          type: 'error',
          duration: 10000,
        })
      }
      if (nodes['0'] && nodes['0'].length > 0) {
        this.$notify({
          text: `${capitalize(cmd)} successful on ${pluralize(nodes['0'].length, 'node')}:<br><br>` + nodes['0'].join('<br>'),
          type: 'success',
          duration: 6000,
        })
      }
    },

    changeFirmwareFile (ref) {
      this.firmwareFile = this.$refs[ref].files[0]
    },

    flashFirmware (ref) {
      let selectedNodes = this.currentNode ? [this.currentNode] : this.selectedNodes
      delete this.currentNode

      if (selectedNodes.length === 0) {
        this.$notify({ text: `Select some nodes first`, type: 'warning' })
        return
      }

      if (this.firmwareFile === undefined) return

      this.$notify({ text: 'Uploading file...', type: 'info', duration: -1 })

      var reader = new FileReader()

      reader.onload = (function (vm, selectedNodes) {
        return async function (e) {
          vm.$notify({ clean: true }) // close pending notification

          vm.firmwareIsBinary = vm.firmwareFile.name.endsWith('.bin')
          if (!vm.firmwareIsBinary) {
            let res = await iotlab.checkFirmware(e.target.result)
            vm.$notify({ text: `firmware format ${res.format}`, type: res.format === 'unknown' ? 'error' : 'info' })
            if (res.format === 'unknown') return
          }

          vm.$notify({ text: 'Flashing firmware...', type: 'info', duration: -1 })
          $('.modal').modal('hide')

          let nodes
          if (!vm.firmwareIsBinary) {
            nodes = await iotlab.flashFirmware(vm.id, selectedNodes, e.target.result).catch(err => {
              vm.$notify({ clean: true }) // close pending notification
              vm.$notify({ text: err.response.data.message, type: 'error' })
            })
          } else {
            nodes = await iotlab.flashBinaryFirmware(vm.id, selectedNodes, e.target.result,
              parseInt(vm.firmwareBinaryOffset, 16)).catch(err => {
              vm.$notify({ clean: true }) // close pending notification
              vm.$notify({ text: err.response.data.message, type: 'error' })
            })
          }

          let validNodes = Object.values(nodes).reduce((a, b) => a.concat(b))
          let invalidNodes = selectedNodes.filter(n => !validNodes.includes(n))

          vm.$notify({ clean: true }) // close pending notification

          if (invalidNodes.length > 0) {
            vm.$notify({
              text: `Flash not supported on ${pluralize(invalidNodes.length, 'node')}:<br><br>` + invalidNodes.join('<br>'),
              type: 'warning',
              duration: 6000,
            })
          }
          if (nodes['1'] && nodes['1'].length > 0) {
            vm.$notify({
              text: `Flash failed on ${pluralize(nodes['1'].length, 'node')}:<br><br>` + nodes['1'].join('<br>'),
              type: 'error',
              duration: 10000,
            })
          }
          if (nodes['0'] && nodes['0'].length > 0) {
            vm.$notify({
              text: `Flash successful on ${pluralize(nodes['0'].length, 'node')}:<br><br>` + nodes['0'].join('<br>'),
              type: 'success',
              duration: 6000,
            })
          }
        }
      })(this, selectedNodes)

      reader.readAsDataURL(this.firmwareFile)
    },

    async flashResourcesFirmware (firmware) {
      let selectedNodes = this.currentNode ? [this.currentNode] : this.selectedNodes
      delete this.currentNode
      $('.modal').modal('hide')

      this.$notify({ text: 'Flashing firmware...', type: 'info', duration: -1 })

      let nodes = await iotlab.flashResourcesFirmware(this.id, selectedNodes, firmware).catch(err => {
        this.$notify({ clean: true })
        this.$notify({ text: err.response.data.message || 'An error occured', type: 'error' })
      })
      let validNodes = Object.values(nodes).reduce((a, b) => a.concat(b))
      let invalidNodes = selectedNodes.filter(n => !validNodes.includes(n))

      this.$notify({ clean: true })

      if (invalidNodes.length > 0) {
        this.$notify({
          text: `Flash not supported on ${pluralize(invalidNodes.length, 'node')}:<br><br>` + invalidNodes.join('<br>'),
          type: 'warning',
          duration: 6000,
        })
      }
      if (nodes['1'] && nodes['1'].length > 0) {
        this.$notify({
          text: `Flash failed on ${pluralize(nodes['1'].length, 'node')}:<br><br>` + nodes['1'].join('<br>'),
          type: 'error',
          duration: 10000,
        })
      }
      if (nodes['0'] && nodes['0'].length > 0) {
        this.$notify({
          text: `Flash successful on ${pluralize(nodes['0'].length, 'node')}:<br><br>` + nodes['0'].join('<br>'),
          type: 'success',
          duration: 6000,
        })
      }
    },

    async updateMonitoring (profile) {
      let selectedNodes = this.currentNode ? [this.currentNode] : this.selectedNodes
      delete this.currentNode
      $('.modal').modal('hide')

      let nodes = await iotlab.updateMonitoring(this.id, selectedNodes, profile).catch(err => {
        this.$notify({ text: err.response.data.message || 'An error occured', type: 'error' })
      })
      let validNodes = Object.values(nodes).reduce((a, b) => a.concat(b))
      let invalidNodes = selectedNodes.filter(n => !validNodes.includes(n))

      if (invalidNodes.length > 0) {
        this.$notify({
          text: `Update monitoring not supported on ${pluralize(invalidNodes.length, 'node')}:<br><br>` + invalidNodes.join('<br>'),
          type: 'warning',
          duration: 6000,
        })
      }
      if (nodes['1'] && nodes['1'].length > 0) {
        this.$notify({
          text: `Update monitoring failed on ${pluralize(nodes['1'].length, 'node')}:<br><br>` + nodes['1'].join('<br>'),
          type: 'error',
          duration: 10000,
        })
      }
      if (nodes['0'] && nodes['0'].length > 0) {
        this.$notify({
          text: `Update monitoring successful on ${pluralize(nodes['0'].length, 'node')}:<br><br>` + nodes['0'].join('<br>'),
          type: 'success',
          duration: 6000,
        })
      }
    },

    hasCamera (node) {
      let n = this.nodes.find(n => n.network_address === node)
      return n ? n.camera === '1' : false
    },

    toggleCamera (node) {
      this.nodesCameraState[node] = !this.nodesCameraState[node]
      this.$forceUpdate()
      this.$nextTick(() => {
        let term = this.$refs[`term_${node}`][0]
        term.fit()
      })
    },

    cameraVisible (node) {
      return this.nodesCameraState[node] === true
    },

    cameraUrl (hostname) {
      if (this.token !== undefined && this.hasCamera(hostname) && this.cameraVisible(hostname)) {
        let [node, site] = hostname.split('.')
        let apiHost = import.meta.env.VUE_APP_IOTLAB_HOST
        let url = `https://${apiHost}/camera/${site}/${this.id}/${node}/${this.token}`
        return url
      }
    },

    toggleSniffer (node) {
      this.$refs[`sniffer_${node}`][0].toggle()
    },

    toggleTerminal (node, mode = 'serial') {
      let term = this.$refs[`term_${node}`][0]
      if (term.attached) {
        // hide terminal
        term.disconnect()
        term.detach()
        if (term.mode === mode) return
      }
      // show terminal
      term.mode = mode
      term.attach()
      term.focus()
      term.connect()
    },
  },
}
</script>

<style scoped>
.fa-strike::after {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  bottom: 0;
  right: 0;
  border-bottom: 1.5px solid var(--bs-danger);
  transform: translateY(-6px) translateX(-5px) rotate(-35deg);
}
.table-striped tbody tr:nth-of-type(4n+1),
.table-striped tbody tr:nth-of-type(4n+2) {
  background-color: rgba(var(--bs-emphasis-color-rgb), 0.05);
}
.table-striped tbody tr:nth-of-type(4n+3),
.table-striped tbody tr:nth-of-type(4n) {
  background-color: rgba(0, 0, 0, 0);
}
.v-resizable {
  resize: vertical;
  overflow-y: scroll;
}
.camera {
  height: 240px;
  width: 320px;
}
.durationProgress::after,.durationProgress::before {
  top: 0;
  height: 100%;
}
</style>
