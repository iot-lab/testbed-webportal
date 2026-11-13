<template>
  <div class="container mt-3">
    <h4>All experiments
      <span v-if="username">for user <span class="text-muted">{{username}}</span></span>
    </h4>
    <p v-if="total.running != undefined">
      <span class="badge rounded-pill text-bg-success">{{total.running}}</span> Running
      <span class="badge rounded-pill text-bg-warning">{{total.upcoming}}</span> Scheduled
      <span class="badge rounded-pill text-bg-dark">{{total.terminated}}</span> Completed
    </p>
    <p v-else>
      <span class="badge rounded-pill text-bg-success">?</span> Running
      <span class="badge rounded-pill text-bg-warning">?</span> Scheduled
      <span class="badge rounded-pill text-bg-dark">?</span> Completed
    </p>
    <experiment-list ref="runningExpList" title="Scheduled" :user="username" state="all_scheduled" @completed="updateTotal"></experiment-list>
    <template v-if="total.terminated">
      <experiment-list title="Recent" :user="username" state="all_terminated" :show="20" :total="total.terminated" :step="100" @started="refreshRunning" @loaded="spinner = false"></experiment-list>
    </template>
    <template v-if="spinner">
      <i class="fa fa-spinner fa-spin fa-fw me-1"></i>
      <i>loading experiments</i>
    </template>
  </div> <!-- container -->
</template>

<script>
import {iotlab} from '@/rest'
import ExperimentList from '@/components/ExperimentList'

export default {
  name: 'AdminExperiments',

  components: {ExperimentList},

  props: {
    username: {
      type: String,
      default: () => '',
    },
  },

  data () {
    return {
      total: {},
      spinner: true,
    }
  },

  created () {
    this.updateTotal()
  },

  methods: {
    async updateTotal () {
      this.total = await iotlab.getAllExperimentsCount(this.username)
      // hide spinner as we are not going to fetch terminated experiments
      if (this.total.terminated === 0) this.spinner = false
    },
    refreshRunning () {
      this.$refs.runningExpList.refresh()
    },
  },
}
</script>
