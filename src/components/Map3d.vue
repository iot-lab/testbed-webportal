<template>
  <div id="map">
    <div class="card card-body bg-body-tertiary text-center" v-if="nbSites > 1">
      <p class="lead mt-2">
        <i class="fa fa-map-o fa-fw fa-lg" aria-hidden="true"></i>
        Select a site to view its map
      </p>
      <ul class="nav nav-pills justify-content-center">
        <li class="nav-item" v-for="site in sites">
          <a class="nav-link text-capitalize bg-body-tertiary" href="#" @click.prevent="setSite(site)">{{site}}</a>
        </li>
      </ul>
    </div>
    <div id="map3d" oncontextmenu="return false"></div>
    <div id="nodeInfo" class="p-2 text-white"></div>
    <div id="linksInfo" class="px-2 small text-white" v-if="nbSites === 1 && linksInfo">{{linksInfo}}</div>
    <form id="cameraInfo" class="m-2 d-flex align-items-center">
      <div class="input-group input-group-sm w-auto" v-if="nbSites === 1 && siteCameras.length > 1">
        <span class="input-group-text">View</span>
        <select v-model="camera" class="bg-body-tertiary form-select" @change="setCamera">
          <option v-for="cam in cameras[site]" :value="cam" :selected="camera !== undefined && cam.name === camera.name">{{cam.name}}</option>
        </select>
      </div>
    </form>
    <radio-links-bar id="linksBar" class="p-2" v-if="nbSites === 1 && config" :summaries="summaries" v-model="config"
                     :shown="linksShown" :folded="settingsFolded" @shown="showLinks" @folded="settingsFolded = $event"></radio-links-bar>
  </div>
</template>

<script>
import { map3d } from '@/assets/map3d/map3d'
import SiteCameras from '@/assets/map3d/SiteCameras.config'
import { METRICS, defaultConfig, fewLinks, linkColor, linkParams, measured, neighborParams, nodeLines, pairLines } from '@/assets/map3d/links'
import RadioLinksBar from '@/components/RadioLinksBar'
import { iotlab } from '@/rest'
import $ from 'jquery'

// the links of the node under the mouse are read once the mouse rests on it,
// not for each node it crosses: after this many milliseconds
const HOVER_DELAY = 150

// nodes of a request of the links inside a set, at most (the API refuses more)
const SELECTION_MAX = 300

const HINT = 'Links of the node under the mouse, or between the selected nodes'

// the choice of the viewer to show the links, kept by their browser: off
// until they turn it on
const SHOWN_KEY = 'radioLinksShown'

function storedShown () {
  try {
    return localStorage.getItem(SHOWN_KEY) === 'true'
  } catch (error) {
    return false
  }
}

function storeShown (shown) {
  try {
    localStorage.setItem(SHOWN_KEY, String(shown))
  } catch (error) {
    // private window or storage blocked: the choice lasts for the page
  }
}

// a phone: the settings start folded under the header of the box
function narrowScreen () {
  return typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 575.98px)').matches
}

function nodeName (address) {
  return address.split('.')[0]
}

function countLinks (lines) {
  if (lines.length === 0) {
    return 'No link'
  }
  return lines.length === 1 ? '1 link' : `${lines.length} links`
}

export default {
  name: 'Map3d',

  components: {
    RadioLinksBar,
  },

  props: {
    nodes: {
      // Node list to display on the map for selection
      type: Array,
      default: () => [],
    },
    selectedNodes: {
      // Already selected nodes to highlight on the map
      type: Array,
      default: () => [],
    },
    value: {
      // Currently selected nodes value or v-model
      type: Array,
      default: () => [],
    },
    shows: {
      // Start/stop rendering when map is shown/hidden
      type: Boolean,
      default: true,
    },
  },

  data () {
    return {
      cameras: SiteCameras,
      camera: undefined,
      // radios measured on the site of the map, the site they were read for,
      // and the configuration of the links shown: null without measures
      summaries: [],
      radioSite: null,
      config: null,
      // network address of the node under the mouse
      hovered: null,
      linksInfo: '',
      // the links drawn, and the settings folded under the header of the box
      linksShown: storedShown(),
      settingsFolded: narrowScreen(),
    }
  },

  created () {
    map3d.setSelectedCallback(this.selectionChanged)
    map3d.setHoverCallback(this.hoverChanged)
    // the map is shared by the pages: it starts from the selection of this
    // one, not from what was selected on the page before
    map3d.setSelectedNodes(this.value)
    // the answers of the API, by request; the number of the last drawing of
    // the lines, an answer that arrives after another drawing is not drawn
    this.answers = new Map()
    this.drawings = 0
    this.hoverTimer = undefined
  },

  beforeDestroy () {
    clearTimeout(this.hoverTimer)
  },

  computed: {
    sites () {
      return [...new Set(this.nodes.map(node => node.site))].sort()
    },
    nbSites () {
      return this.sites.length
    },
    site () {
      return this.sites[0]
    },
    siteCameras () {
      return SiteCameras[this.site] || []
    },
    // the site whose map is shown, null when several sites are listed
    mapSite () {
      return this.nbSites === 1 ? this.site : null
    },
    // the selected nodes of the site of the map
    siteSelection () {
      return this.value.filter(node => node.network_address.split('.')[1] === this.site)
    },
    thresholdText () {
      const {metric, threshold} = this.config
      return threshold === null ? '' : `, ${METRICS[metric].label} at least ${METRICS[metric].format(threshold)}`
    },
  },

  watch: {
    nodes: function (nodes) {
      if (this.nbSites > 1) {
        $('#map3d').hide()
        $('#nodeInfo').hide()
        $('#cameraInfo').hide()
      } else {
        $('#map3d').show()
        $('#nodeInfo').show()
        $('#cameraInfo').show()
        if (this.shows) {
          console.debug(this.shows)
          map3d.loadNodes(this.nodes)
          map3d.init()
          if (this.siteCameras.length > 0) {
            this.camera = this.siteCameras[0]
            this.setCamera()
          }
          this.drawLines()
        }
      }
    },
    mapSite: function (site) {
      if (site) {
        this.loadRadio(site)
      }
    },
    config: function () {
      this.drawLines()
    },
    selectedNodes: function (nodes) {
      // map3d.setSelectedNodes(value)
    },
    value: function (value) {
      map3d.setSelectedNodes(value)
      this.drawLines()
    },
    shows: function (shows) {
      console.debug('shows', shows)
      if (shows) {
        map3d.loadNodes(this.nodes)
        map3d.init()
        if (this.siteCameras.length > 0) {
          this.camera = this.siteCameras[0]
          this.setCamera()
        }
        this.drawLines()
      }
    },
  },

  methods: {
    selectionChanged (selectedNodes) {
      // emit input event compatible with v-model
      this.$emit('input', selectedNodes)
    },
    setSite (site) {
      this.$emit('selectSite', site)
    },
    setCamera () {
      let origin = this.camera.origin
      let camera = this.camera.camera
      map3d.setScenePosition(origin.x, origin.y, origin.z)
      map3d.setCameraRect(camera.x, camera.y, camera.z)
    },
    // the radios measured on a site: none for a site never measured, or with
    // an API without the radio routes
    async loadRadio (site) {
      this.summaries = []
      this.radioSite = null
      this.config = null
      this.answers = new Map()
      this.linksInfo = ''
      let summaries
      try {
        summaries = await iotlab.getRadio(site)
      } catch (error) {
        summaries = []
      }
      if (site !== this.mapSite || !summaries || summaries.length === 0) {
        return
      }
      this.summaries = summaries
      this.radioSite = site
      this.config = defaultConfig(summaries)
    },
    showLinks (shown) {
      this.linksShown = shown
      storeShown(shown)
      this.drawLines()
    },
    hoverChanged (node) {
      clearTimeout(this.hoverTimer)
      this.hovered = node ? node.network_address : null
      if (node) {
        this.hoverTimer = setTimeout(this.drawLines, HOVER_DELAY)
      } else {
        this.drawLines()
      }
    },
    // the lines of the node under the mouse, else the ones between the
    // selected nodes, else all of them when they are few
    async drawLines () {
      if (!this.config || this.radioSite !== this.mapSite) {
        return
      }
      const drawing = ++this.drawings
      if (!this.linksShown) {
        map3d.setLines([], null)
        this.linksInfo = ''
        return
      }
      const config = this.config
      let shown
      try {
        shown = await this.linesToDraw(config)
      } catch (error) {
        shown = {lines: [], hovered: null, info: 'The links could not be read'}
      }
      if (drawing !== this.drawings) {
        return
      }
      map3d.setLines(shown.lines.map(line => ({from: line.from, to: line.to, color: linkColor(config.metric, line.value)})), shown.hovered)
      this.linksInfo = shown.info
    },
    async linesToDraw (config) {
      if (this.hovered) {
        const hovered = this.hovered
        const answer = await this.read('links', {channel: config.channel, power: config.power, node: nodeName(hovered)})
        if (!measured(answer, hovered)) {
          return {lines: [], hovered, info: `Not measured on channel ${config.channel} at ${config.power} dBm: its links are unknown`}
        }
        const lines = nodeLines(answer, hovered, config)
        return {lines, hovered, info: countLinks(lines) + this.thresholdText}
      }
      const selection = this.siteSelection
      if (selection.length >= 2) {
        if (selection.length > SELECTION_MAX) {
          return {lines: [], hovered: null, info: `Links between ${SELECTION_MAX} selected nodes at most`}
        }
        const names = selection.map(node => nodeName(node.network_address)).sort().join(',')
        const answer = await this.read('links', {...linkParams(config), nodes: names})
        if (answer.truncated) {
          return {lines: [], hovered: null, info: 'Too many links between the selected nodes: choose a threshold'}
        }
        const lines = pairLines(answer, config)
        return {lines, hovered: null, info: `${countLinks(lines)} between the ${selection.length} selected nodes${this.thresholdText}`}
      }
      if (!fewLinks(await this.read('neighbors', neighborParams(config)))) {
        return {lines: [], hovered: null, info: HINT}
      }
      const answer = await this.read('links', linkParams(config))
      if (answer.truncated) {
        return {lines: [], hovered: null, info: HINT}
      }
      const lines = pairLines(answer, config)
      return {lines, hovered: null, info: `${countLinks(lines)} of the site${this.thresholdText}`}
    },
    // an answer of the radio routes of the API, asked once; asked again after
    // a failure
    read (route, params) {
      const answers = this.answers
      const key = JSON.stringify([route, this.radioSite, this.config.radio, params])
      if (!answers.has(key)) {
        const request = route === 'links'
          ? iotlab.getRadioLinks(this.radioSite, this.config.radio, params)
          : iotlab.getRadioNeighbors(this.radioSite, this.config.radio, params)
        answers.set(key, request)
        request.catch(() => answers.delete(key))
      }
      return answers.get(key)
    },
  },
}
</script>

<style scoped>
#map3d {
  height: 500px;
  background: lightgray;
}
#map {
  position: relative;
}
#nodeInfo {
  position: absolute;
  top: 0;
  left: 0;
  user-select: none;
}
#linksInfo {
  position: absolute;
  top: 2.25rem;
  left: 0;
  user-select: none;
}
#cameraInfo {
  position: absolute;
  top: 0;
  right: 0;
  user-select: none;
}
/* the selectors of the links in a box on the right of the map, under the
   selector of the view; the mouse goes through the box between its selectors
   (RadioLinksBar), to the nodes under it */
#linksBar {
  position: absolute;
  top: 3rem;
  right: 0.5rem;
  width: 17.5rem;
  max-width: calc(100% - 1rem);
  user-select: none;
  pointer-events: none;
  background: rgba(33, 37, 41, 0.75);
  border-radius: var(--bs-border-radius);
}
/* a phone: the box takes the width of the map, at its bottom, clear of the
   texts of the node and of the links at its top */
@media (max-width: 575.98px) {
  #linksBar {
    top: auto;
    bottom: 0.5rem;
  }
}
</style>
