<template>
  <form @submit.prevent="updateProfile" class="mt-3">
    <div class="form-group">
      <label class="mr-3 my-label">Name</label>
      <input v-model="profile.profilename" type="text" class="form-control" placeholder="Profile name" ref="name"
        style="max-width: 300px; display: inline-block"
        :class="{'is-invalid': !nameValidation}">
      <div class="invalid-feedback">
        Invalid name. Only alphanumeric characters allowed [0-9A-Za-z_]
      </div>
    </div>
    <div class="form-group">
      <label class="mr-3 my-label">Architecture</label>
      <label class="custom-control custom-radio custom-control-inline">
        <input name="radio-archi" type="radio" class="custom-control-input" v-model="profile.nodearch" value="m3">
        <span class="custom-control-label">M3</span>
      </label>
      <label class="custom-control custom-radio custom-control-inline">
        <input name="radio-archi" type="radio" class="custom-control-input" v-model="profile.nodearch" value="a8">
        <span class="custom-control-label">A8</span>
      </label>
      <label class="custom-control custom-radio custom-control-inline">
        <input name="radio-archi" type="radio" class="custom-control-input" v-model="profile.nodearch" value="custom">
        <span class="custom-control-label">Other</span>
      </label>
    </div>
    <div class="form-group">
      <label class="mr-3 my-label">Monitor</label>
      <label class="custom-control custom-checkbox custom-control-inline">
        <input name="checkbox-monitor" type="checkbox" class="custom-control-input" v-model="showConso">
        <span class="custom-control-label">Consumption <i class="fa fa-bolt text-muted"></i></span>
      </label>
      <label class="custom-control custom-checkbox custom-control-inline">
        <input name="checkbox-monitor" type="checkbox" class="custom-control-input" v-model="showRadio">
        <span class="custom-control-label">Radio <i class="fa fa-wifi text-muted"></i></span>
      </label>
      <label class="custom-control custom-checkbox custom-control-inline">
        <input name="checkbox-monitor" type="checkbox" class="custom-control-input" v-model="showEvents">
        <span class="custom-control-label">Events <i class="fa fa-exchange text-muted"></i></span>
      </label>
    </div>
    <fieldset class="card bg-light pt-2 px-3 mb-3" v-if="showConso">
      <div class="form-group">
        <label class="mr-3 my-label"><i class="fa fa-bolt"></i></label>
        <label class="custom-control custom-checkbox custom-control-inline">
          <input name="checkbox-conso" type="checkbox" class="custom-control-input" v-model="profile.consumption.current">
          <span class="custom-control-label">Current</span>
        </label>
        <label class="custom-control custom-checkbox custom-control-inline">
          <input name="checkbox-conso" type="checkbox" class="custom-control-input" v-model="profile.consumption.voltage">
          <span class="custom-control-label">Voltage</span>
        </label>
        <label class="custom-control custom-checkbox custom-control-inline">
          <input name="checkbox-conso" type="checkbox" class="custom-control-input" v-model="profile.consumption.power">
          <span class="custom-control-label">Power</span>
        </label>
      </div>
      <div class="form-group">
        <label class="mr-3 my-label">Period</label>
        <label class="ustom-control-inline">
          <select class="custom-select" v-model="profile.consumption.period">
            <option value="140">140 µs</option>
            <option value="204">204 µs</option>
            <option value="332">332 µs</option>
            <option value="588">588 µs</option>
            <option value="1100">1100 µs</option>
            <option value="2116">2116 µs</option>
            <option value="4156">4156 µs</option>
            <option value="8244">8244 µs</option>
          </select>
        </label>
      </div>
      <div class="form-group">
        <label class="mr-3 my-label">Average</label>
        <label class="ustom-control-inline">
          <select class="custom-select" v-model="profile.consumption.average" placeholder="avg">
            <option value="1">1</option>
            <option value="4">4</option>
            <option value="16">16</option>
            <option value="64">64</option>
            <option value="256">256</option>
            <option value="128">428</option>
            <option value="512">512</option>
            <option value="1024">1024</option>
          </select>
        </label>
      </div>
    </fieldset>
    <fieldset class="card bg-light pt-2 px-3 mb-3" v-if="showRadio">
      <div class="form-group">
        <label class="mr-3 my-label"><i class="fa fa-wifi"></i></label>
        <label class="custom-control custom-radio custom-control-inline">
          <input name="radio-mode" type="radio" class="custom-control-input" v-model="profile.radio.mode" value="rssi">
          <span class="custom-control-label">rssi</span>
        </label>
        <label class="custom-control custom-radio custom-control-inline">
          <input name="radio-mode" type="radio" class="custom-control-input" v-model="profile.radio.mode" value="sniffer">
          <span class="custom-control-label">sniffer</span>
        </label>
      </div>
      <div class="form-group">
        <label class="mr-3 my-label">Channels</label>
        <multiselect v-model="profile.radio.channels"
          :placeholder="`select ${profile.radio.mode === 'rssi' ? 'channels' : 'channel'}`"
          :options="[11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26]"
          :allow-empty="true"
          :searchable="true"
          :show-labels="false"
          :close-on-select="profile.radio.mode === 'sniffer'"
          :multiple="profile.radio.mode === 'rssi'"
          :class="{'mymultiselect': true, 'invalid': profile.radio.channels.length === 0}"
          style="max-width: 300px; display: inline-block; z-index: 3">
        </multiselect>
        <!-- <div class="invalid-feedback" :style="{'display': (dirty.category && !profile.category) ? 'block': 'none'}">
          The user category field is required.
        </div> -->
      </div>
      <div class="form-group" v-if="profile.radio.mode === 'rssi'">
        <label class="mr-3 my-label">Period</label>
        <div class="input-group" style="display: inline-flex; max-width: 300px;">
          <input v-model="profile.radio.period" type="number" class="form-control" min="1" max="65535" step="1">
          <div class="input-group-append">
            <span class="input-group-text">ms</span>
          </div>
        </div>
      </div>
      <div class="form-group" v-if="profile.radio.mode === 'rssi' && profile.radio.channels && profile.radio.channels.length > 1">
        <label class="mr-3 my-label">Measures</label>
        <div class="input-group" style="display: inline-flex; max-width: 300px;">
          <input v-model="profile.radio.num_per_channel" type="range" max="255" min="1" step="1">
          <span class="xinput-group-addon">{{profile.radio.num_per_channel}} per channel</span>
        </div>
      </div>
    </fieldset>
    <fieldset class="card bg-light pt-2 px-3 mb-3" v-if="showEvents">
      <div class="form-group">
        <label class="mr-3 my-label">GPIO lines</label>
        <input v-model="gpios" type="text" class="form-control" placeholder="gpio1 gpio2"
          style="max-width: 300px; display: inline-block"
          :class="{'is-invalid': !gpiosValidation}">
        <div class="invalid-feedback">
          Names of the GPIO lines of the nodes, separated by spaces [0-9A-Za-z_]
        </div>
        <small class="form-text text-muted form-help">
          Edges of these GPIO lines of the nodes, timestamped by the control node
        </small>
      </div>
    </fieldset>
    <div class="form-group">
      <label class="mr-3 my-label">Outputs</label>
      <label class="custom-control custom-checkbox custom-control-inline">
        <input name="checkbox-outputs" type="checkbox" class="custom-control-input" v-model="outputs" value="oml">
        <span class="custom-control-label">OML <small class="text-muted">(deprecated)</small></span>
      </label>
      <label class="custom-control custom-checkbox custom-control-inline">
        <input name="checkbox-outputs" type="checkbox" class="custom-control-input" v-model="outputs" value="jsonl">
        <span class="custom-control-label">JSON lines</span>
      </label>
      <label class="custom-control custom-checkbox custom-control-inline">
        <input name="checkbox-outputs" type="checkbox" class="custom-control-input" v-model="outputs" value="streaming">
        <span class="custom-control-label">Streaming <i class="fa fa-line-chart text-muted"></i></span>
      </label>
    </div>
    <fieldset class="card bg-light pt-2 px-3 mb-3" v-if="outputs.includes('streaming')">
      <div class="form-group">
        <label class="mr-3 my-label">Destinations</label>
        <multiselect v-model="streaming.destinations"
          placeholder="select destinations"
          :options="destinationOptions"
          :custom-label="destinationLabel"
          :allow-empty="true"
          :searchable="false"
          :show-labels="false"
          :close-on-select="false"
          :multiple="true"
          :max="3"
          :class="{'mymultiselect': true, 'invalid': streaming.destinations.length === 0}"
          style="max-width: 400px; display: inline-block; z-index: 2">
        </multiselect>
        <small class="form-text text-muted form-help">
          The monitored measures selected above are streamed.
          iotlab: the testbed database. Your own destinations (at most 2) are set in
          <router-link :to="{name: 'account', hash: '#destinations'}">My Account</router-link>.
        </small>
      </div>
      <div class="form-group">
        <label class="mr-3 my-label">Period</label>
        <div class="input-group" style="display: inline-flex; max-width: 300px;">
          <input v-model.number="streaming.period" type="number" class="form-control"
            :min="minStreamPeriod" max="3600000" step="1"
            :class="{'is-invalid': !periodValidation}">
          <div class="input-group-append">
            <span class="input-group-text">ms</span>
          </div>
          <div class="invalid-feedback">
            From {{minStreamPeriod}} to 3600000 ms{{ minStreamPeriod > 0 ? ' with iotlab' : ', 0: no downsampling' }}
          </div>
        </div>
      </div>
    </fieldset>
    <div class="form-group">
      <!-- <button class="btn" type="submit">Back</button> -->
      <button class="btn btn-success" type="submit">Save profile</button>
    </div>

    <!-- <div class="form-group">
      <label class="form-control-label">Architecture</label>
      <input placeholder="Profile name" v-model="profile.profilename" name="profilename"
        class="form-control" type="text" v-validate="'required'"
        :class="{'is-invalid': errors.has('profilename') }">
      <div class="invalid-feedback" v-show="errors.has('profilename')">
        {{ errors.first('profilename') }}
      </div>
    </div> -->

  </form>
</template>

<script>
import Multiselect from 'vue-multiselect'
import { iotlab } from '@/rest'
// import { Validator } from 'vee-validate'

export default {
  name: 'MonitoringForm',
  components: { Multiselect },

  props: {
    monitoringProfile: {
      type: Object,
      default: () => {},
    },
  },

  data () {
    return {
      showConso: false,
      showRadio: false,
      showEvents: false,
      // names of the GPIO lines of the events, separated by spaces
      gpios: '',
      // measures outputs: OML files by default (the gateways' default)
      outputs: ['oml'],
      streaming: {
        destinations: ['iotlab'],
        period: 100,
      },
      // destinations of the user (names), besides iotlab
      userDestinations: [],
      profile: {
        profilename: '',
        power: 'dc',
        consumption: {
          current: false,
          voltage: false,
          power: false,
          period: 8244,
          average: 4,
        },
        radio: {
          mode: 'rssi',
          channels: [11],
          period: 1000,
          num_per_channel: 1,
        },
      },
    }
  },

  async mounted () {
    if (!this.monitoringProfile.profilename) {
      this.$refs.name.focus()
    }
    try {
      const destinations = await iotlab.getStreamingDestinations()
      this.userDestinations = destinations.map(d => d.name)
    } catch (err) {
      // testbed manager without destinations: iotlab only
      this.userDestinations = []
    }
  },

  watch: {
    monitoringProfile: function (profile) {
      this.profile = Object.assign({}, this.profile, profile)
      this.showConso = this.profileHasConsumption(profile)
      this.showRadio = profile.radio !== undefined
      this.showEvents = profile.events !== undefined && profile.events !== null
      this.gpios = this.showEvents ? profile.events.gpios.join(' ') : ''
      this.outputs = profile.outputs ? [...profile.outputs] : ['oml']
      const streaming = profile.streaming || {}
      this.streaming = {
        destinations: streaming.destinations ? [...streaming.destinations] : ['iotlab'],
        period: streaming.period !== undefined ? streaming.period : 100,
      }
      this.$refs.name.blur()
    },
  },

  computed: {
    nameValidation () {
      return this.profile.profilename.match(/^[0-9A-Za-z_]*$/)
    },
    gpioNames () {
      return this.gpios.split(/[\s,]+/).filter(name => name)
    },
    gpiosValidation () {
      return this.gpioNames.every(name => /^[0-9A-Za-z_]+$/.test(name))
    },
    destinationOptions () {
      // a destination of a profile deleted since stays shown
      return [...new Set(['iotlab', ...this.userDestinations, ...this.streaming.destinations])]
    },
    minStreamPeriod () {
      // the testbed database keeps millisecond timestamps
      return this.streaming.destinations.includes('iotlab') ? 1 : 0
    },
    periodValidation () {
      const period = this.streaming.period
      return Number.isInteger(period) && period >= this.minStreamPeriod && period <= 3600000
    },
  },

  methods: {
    async validate () {
      // return this.$validator.validateAll().then((validated) => {
      //   if (!validated || !this.profile.country || !this.profile.category) {
      //     this.dirty.category = this.dirty.country = true
      //     console.log('User form is not valid.')
      //     return false
      //   }
      //   return true
      // })
    },

    destinationLabel (name) {
      return name === 'iotlab' ? 'iotlab (testbed database)' : name
    },
    profileHasConsumption (profile) {
      if (!profile.consumption) return false
      return profile.consumption.current || profile.consumption.voltage || profile.consumption.power
    },
    async updateProfile () {
      let profile = Object.assign({}, this.profile)
      if (profile.radio.mode === 'sniffer') {
        delete profile.radio.period
        delete profile.radio.num_per_channel
        if (typeof profile.radio.channels === 'object') profile.radio.channels = [profile.radio.channels[0]]
        if (typeof profile.radio.channels === 'number') profile.radio.channels = [profile.radio.channels]
      } else {
        if (profile.radio.channels.length < 2) profile.radio.num_per_channel = 0
      }
      if (!this.showConso) delete profile.consumption
      if (!this.showRadio) delete profile.radio
      delete profile.events
      if (this.showEvents) profile.events = {gpios: [...new Set(this.gpioNames)]}
      profile.outputs = [...this.outputs]
      delete profile.streaming
      if (profile.outputs.includes('streaming')) {
        profile.streaming = {
          destinations: [...this.streaming.destinations],
          period: this.streaming.period,
        }
      }

      if (!profile.profilename) {
        this.$notify({text: 'Name is empty', type: 'warning'})
        this.$refs.name.focus()
        return
      }
      if (!profile.nodearch) {
        this.$notify({text: 'Select Architecture first', type: 'warning'})
        return
      }
      if (profile.outputs.length === 0) {
        this.$notify({text: 'Select an output of the measures', type: 'warning'})
        return
      }
      if (profile.streaming) {
        if (profile.streaming.destinations.length === 0) {
          this.$notify({text: 'Select a streaming destination', type: 'warning'})
          return
        }
        if (!this.periodValidation) {
          this.$notify({text: 'Invalid streaming period', type: 'warning'})
          return
        }
      }
      if (profile.events && (profile.events.gpios.length === 0 || !this.gpiosValidation)) {
        this.$notify({text: 'Set the names of the GPIO lines of the events', type: 'warning'})
        return
      }
      if (!this.profileHasConsumption(profile) && !this.showRadio && !this.showEvents) {
        // this.$notify({text: `${JSON.stringify(profile)}`, type: 'info', duration: 10000})
        this.$notify({text: 'Select something to monitor', type: 'warning'})
        console.log(profile)
        return
      }

      try {
        if (this.monitoringProfile.profilename) {
          // modify existing profile
          await iotlab.updateMonitoringProfile(this.monitoringProfile.profilename, profile)
        } else {
          // create new profile
          await iotlab.createMonitoringProfile(profile)
        }
        this.$notify({text: `Profile ${profile.profilename} saved`, type: 'success'})
        this.$router.push({name: 'listMonitoring'})
      } catch (err) {
        this.$notify({text: err.response.data.message, type: 'error'})
        // this.$notify({text: `${JSON.stringify(profile)}`, type: 'info', duration: 10000})
        console.log(profile)
      }
    },
  },
}
</script>

<style scoped>
/* labels of this form are longer than the 80px of the experiment form */
@media screen and (min-width: 576px) {
  .my-label {
    width: 100px;
  }
  /* help text under the input: label, its mr-3 margin and the space */
  .form-help {
    margin-left: calc(100px + 1rem + 4px);
  }
}
</style>
