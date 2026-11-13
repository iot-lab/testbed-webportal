<template>
  <div v-if="attached" class="sniffer">
    <div class="d-flex align-items-center p-2">
      <input v-model.trim="filter" class="form-control form-control-sm me-2" style="max-width: 300px" placeholder="filter (text of the line)">
      <button class="btn btn-sm btn-outline-light me-2" type="button" @click="paused = !paused">
        <i class="fa fa-fw" :class="paused ? 'fa-play' : 'fa-pause'"></i> {{paused ? 'Resume' : 'Pause'}}
      </button>
      <button class="btn btn-sm btn-outline-light me-2" type="button" @click="clear">
        <i class="fa fa-fw fa-eraser"></i> Clear
      </button>
      <small>{{status}}, {{packets.length}} packet(s), {{received}} received</small>
    </div>
    <pre ref="list" class="sniffer-list mb-0">{{header}}<template v-for="packet in shown"><span
      :key="packet.number" class="sniffer-line" :class="{'sniffer-selected': selected === packet}"
      @click="selected = packet">
{{line(packet)}}</span></template></pre>
    <pre v-if="selected" class="sniffer-details mb-0">{{details}}</pre>
  </div>
</template>

<script>
import { decodePacket, packetLine, packetDetails, hexDump } from '@/sniffer'

// Packets kept in the browser, and displayed
const MAX_PACKETS = 5000
const MAX_SHOWN = 500
// The list is updated a few times per second, not for each packet
const REFRESH_MS = 250

export default {
  name: 'SnifferPanel',

  props: {
    node: String,
    expId: [String, Number],
    user: String,
    token: String,
  },

  data () {
    return {
      attached: false,
      status: 'closed',
      paused: false,
      filter: '',
      packets: [],
      received: 0,
      selected: null,
      start: 0,
      header: '  No.      Time Chan RSSI LQI Source -> Destination   Type      Len Info',
    }
  },

  computed: {
    shown () {
      let packets = this.packets
      if (this.filter) {
        let filter = this.filter.toLowerCase()
        packets = packets.filter(packet => this.line(packet).toLowerCase().includes(filter))
      }
      return packets.slice(-MAX_SHOWN)
    },
    details () {
      return packetDetails(this.selected).concat('', hexDump(this.selected.frame)).join('\n')
    },
  },

  watch: {
    shown () {
      if (this.paused) return
      this.$nextTick(() => {
        let list = this.$refs.list
        if (list) list.scrollTop = list.scrollHeight
      })
    },
  },

  beforeDestroy () {
    this.close()
  },

  methods: {
    line (packet) {
      return packetLine(packet, this.start)
    },
    clear () {
      this.packets = []
      this.selected = null
      this.$pending = []
    },
    toggle () {
      if (this.attached) {
        this.close()
      } else {
        this.open()
      }
    },
    open () {
      this.attached = true
      if (!this.token) {
        this.status = 'experiment token not found'
        return
      }
      let [nodeId, site] = this.node.split('.')
      let url = `wss://${import.meta.env.VUE_APP_IOTLAB_HOST}:443/ws/${site}/${this.expId}/${nodeId}/sniffer`
      this.$pending = []
      let ws = new WebSocket(url, [this.user, 'token', this.token])
      ws.binaryType = 'arraybuffer'
      this.$ws = ws
      this.status = 'connecting'
      ws.onopen = () => { this.status = 'connected' }
      ws.onmessage = event => this.receive(event.data)
      ws.onclose = event => {
        if (event.reason) {
          this.$notify({text: `Closing sniffer: ${event.reason}`, type: 'warning'})
        }
        this.close()
      }
      ws.onerror = () => {
        this.$notify({text: 'Sniffer connection error', type: 'error'})
      }
      this.$timer = setInterval(this.flush, REFRESH_MS)
    },
    close () {
      clearInterval(this.$timer)
      if (this.$ws) this.$ws.close()
      this.$ws = undefined
      this.attached = false
      this.status = 'closed'
    },
    receive (data) {
      this.received += 1
      let packet = decodePacket(data, this.received)
      if (packet === null) return
      if (!this.start) this.start = packet.time
      if (!this.paused) this.$pending.push(packet)
    },
    flush () {
      if (this.$pending.length === 0) return
      this.packets = this.packets.concat(this.$pending).slice(-MAX_PACKETS)
      this.$pending = []
    },
  },
}
</script>

<style scoped>
.sniffer {
  width: 100%;
  color: #fff;
}
.sniffer-list, .sniffer-details {
  color: #fff;
  background-color: #000;
  padding: 0.25rem 0.5rem;
  font-size: 12px;
}
.sniffer-list {
  height: 320px;
  overflow: auto;
}
.sniffer-details {
  max-height: 220px;
  overflow: auto;
  border-top: 1px solid #6c757d;
}
.sniffer-line {
  cursor: pointer;
}
.sniffer-line:hover {
  background-color: #343a40;
}
.sniffer-selected {
  background-color: #2a78d6;
}
</style>
