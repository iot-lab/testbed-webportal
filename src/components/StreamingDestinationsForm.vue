<template>
  <div>
    <p class="text-muted">
      Endpoints receiving the streamed measures of your experiments, in InfluxDB line protocol over HTTPS
      (InfluxDB, VictoriaMetrics, Telegraf...). Choose them in the streaming settings of a monitoring profile,
      besides <code>iotlab</code>, the testbed database.
    </p>
    <table class="table table-sm" v-if="destinations.length">
      <thead>
        <tr><th>Name</th><th>URL</th><th>Authentication</th><th></th></tr>
      </thead>
      <tbody>
        <tr v-for="dest in destinations" :key="dest.name">
          <td>{{dest.name}}</td>
          <td class="text-break"><small>{{dest.url}}</small></td>
          <td>{{dest.auth}}<span v-if="dest.secret_set" class="text-muted"> (secret set)</span></td>
          <td class="text-nowrap text-right">
            <button class="btn btn-sm btn-outline-secondary" type="button" title="Send a test point"
              :disabled="testing === dest.name" @click="testDestination(dest.name)">
              <i class="fa fa-fw" :class="testing === dest.name ? 'fa-spinner fa-spin' : 'fa-paper-plane-o'"></i>
            </button>
            <button class="btn btn-sm btn-outline-primary" type="button" title="Edit" @click="editDestination(dest)">
              <i class="fa fa-fw fa-pencil"></i>
            </button>
            <button class="btn btn-sm btn-outline-danger" type="button" title="Delete" @click="deleteDestination(dest.name)">
              <i class="fa fa-fw fa-trash-o"></i>
            </button>
          </td>
        </tr>
      </tbody>
    </table>
    <p v-else class="font-italic">No destination</p>

    <button class="btn btn-primary" type="button" v-if="!form" @click="newDestination">
      <i class="fa fa-plus"></i> Add a destination
    </button>

    <form class="card bg-light p-3" v-if="form" @submit.prevent="saveDestination">
      <h6>{{editing ? `Edit ${form.name}` : 'New destination'}}</h6>
      <div class="form-group">
        <label for="dest-name">Name</label>
        <input id="dest-name" v-model.trim="form.name" class="form-control" :disabled="editing"
          :class="{'is-invalid': form.name && !nameValid}" maxlength="32" required>
        <small class="form-text text-muted">Letters, digits, '_' and '-', at most 32 characters</small>
      </div>
      <div class="form-group">
        <label for="dest-url">Write URL</label>
        <input id="dest-url" v-model.trim="form.url" class="form-control"
          :class="{'is-invalid': form.url && !urlValid}" maxlength="2048" required
          placeholder="https://influx.example.org/api/v2/write?org=lab&bucket=iotlab">
        <small class="form-text text-muted">https:// only, without credentials: set them in the authentication</small>
      </div>
      <div class="form-group">
        <label for="dest-auth">Authentication</label>
        <select id="dest-auth" v-model="form.auth" class="form-control" style="max-width: 300px">
          <option value="none">None</option>
          <option value="token">Token (InfluxDB 2)</option>
          <option value="bearer">Bearer</option>
          <option value="basic">Basic</option>
        </select>
      </div>
      <div class="form-group" v-if="form.auth !== 'none'">
        <label for="dest-secret">{{form.auth === 'basic' ? 'User and password' : 'Token'}}</label>
        <input id="dest-secret" v-model="form.secret" type="password" class="form-control" autocomplete="new-password"
          :class="{'is-invalid': form.secret && !secretValid}"
          :placeholder="secretPlaceholder" :required="!secretKept">
        <small class="form-text text-muted">
          <span v-if="form.auth === 'basic'"><code>user:password</code>. </span>
          Never shown again once saved<span v-if="secretKept">, leave empty to keep the current one</span>.
        </small>
      </div>
      <div>
        <button class="btn btn-success" type="submit" :disabled="!formValid">
          {{editing ? 'Update' : 'Add'}}
        </button>
        <button class="btn btn-secondary ml-2" type="button" @click="form = null">Cancel</button>
      </div>
    </form>
  </div>
</template>

<script>
import { iotlab } from '@/rest'

const NAME_PATTERN = /^[0-9A-Za-z_-]{1,32}$/

export default {
  name: 'StreamingDestinationsForm',

  data () {
    return {
      destinations: [],
      // destination being added or edited: {name, url, auth, secret}
      form: null,
      // stored destination being edited, null when adding
      editing: null,
      // name of the destination being tested
      testing: null,
    }
  },

  computed: {
    nameValid () {
      return NAME_PATTERN.test(this.form.name) && this.form.name !== 'iotlab'
    },
    urlValid () {
      try {
        const url = new URL(this.form.url)
        return url.protocol === 'https:' && !url.username && !url.hash
      } catch (err) {
        return false
      }
    },
    secretKept () {
      // the stored secret is kept when the authentication is the same
      return this.editing !== null && this.editing.secret_set && this.editing.auth === this.form.auth
    },
    secretValid () {
      return this.form.auth !== 'basic' || this.form.secret.includes(':')
    },
    secretPlaceholder () {
      return this.secretKept ? '(unchanged)' : ''
    },
    formValid () {
      if (!this.nameValid || !this.urlValid) {
        return false
      }
      if (this.form.auth === 'none') {
        return true
      }
      return this.form.secret ? this.secretValid : this.secretKept
    },
  },

  created () {
    this.load()
  },

  methods: {
    async load () {
      try {
        this.destinations = await iotlab.getStreamingDestinations()
      } catch (err) {
        this.$notify({text: err.response.data.message || 'An error occured', type: 'error'})
      }
    },
    newDestination () {
      this.editing = null
      this.form = {name: '', url: '', auth: 'none', secret: ''}
    },
    editDestination (dest) {
      this.editing = dest
      this.form = {name: dest.name, url: dest.url, auth: dest.auth, secret: ''}
    },
    async saveDestination () {
      const destination = {name: this.form.name, url: this.form.url, auth: this.form.auth}
      if (this.form.auth !== 'none' && this.form.secret) {
        destination.secret = this.form.secret
      }
      try {
        if (this.editing) {
          await iotlab.updateStreamingDestination(this.editing.name, destination)
        } else {
          await iotlab.createStreamingDestination(destination)
        }
        this.$notify({text: `Destination ${destination.name} saved`, type: 'success'})
        this.form = null
        this.editing = null
        await this.load()
      } catch (err) {
        this.$notify({text: err.response.data.message || 'An error occured', type: 'error'})
      }
    },
    async deleteDestination (name) {
      if (!confirm(`Delete destination ${name}?`)) {
        return
      }
      try {
        await iotlab.deleteStreamingDestination(name)
        this.$notify({text: `Destination ${name} deleted`, type: 'success'})
        if (this.editing && this.editing.name === name) {
          this.form = null
          this.editing = null
        }
        await this.load()
      } catch (err) {
        // refused while monitoring profiles use it
        this.$notify({text: err.response.data.message || 'An error occured', type: 'error', duration: 8000})
      }
    },
    async testDestination (name) {
      this.testing = name
      try {
        const result = await iotlab.testStreamingDestination(name)
        if (result.ok) {
          this.$notify({text: `Test point written to ${name}`, type: 'success'})
        } else {
          this.$notify({title: `Test of ${name} failed`, text: result.error, type: 'error', duration: 8000})
        }
      } catch (err) {
        const message = err.response && err.response.data ? err.response.data.detail : err.message
        this.$notify({title: `Test of ${name} failed`, text: message || 'An error occured', type: 'error'})
      } finally {
        this.testing = null
      }
    },
  },
}
</script>
