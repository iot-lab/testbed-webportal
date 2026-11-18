<template>
  <div class="card mb-4">
    <div class="card-header d-flex flex-wrap align-items-center gap-2">
      <h5 class="mb-0 me-auto">{{title}}</h5>
      <slot name="controls"></slot>
      <div class="btn-group btn-group-sm" role="group" :aria-label="`Download ${title}`">
        <button type="button" class="btn btn-outline-secondary" @click="downloadPng" v-tooltip:bottom="'Download as PNG, for slides'">
          <i class="fa fa-image me-1" aria-hidden="true"></i>PNG
        </button>
        <button type="button" class="btn btn-outline-secondary" @click="downloadCsv" v-tooltip:bottom="'Download the data as CSV'">
          <i class="fa fa-file-csv me-1" aria-hidden="true"></i>CSV
        </button>
      </div>
    </div>
    <div class="card-body">
      <stats-chart ref="chart" :type="type" :data="data" :options="options" :title="title" :height="height"></stats-chart>
      <p class="small text-body-secondary mb-0 mt-2" v-if="note">{{note}}</p>
    </div>
  </div>
</template>

<script>
// A chart of the statistics page in a card: its title, its own controls
// (slot), and the downloads as PNG (for slides) and CSV (its data).
import StatsChart from '@/components/StatsChart'
import { csvRows } from '@/statistics'
import { downloadObjectAsCsv } from '@/utils'

export default {
  name: 'ChartCard',

  components: {StatsChart},

  props: {
    title: {type: String, required: true},
    type: {type: String, required: true},
    data: {type: Object, required: true},
    options: {type: Object, default: () => ({})},
    height: {type: Number, default: 320},
    note: {type: String, default: ''},
    // name of the downloaded files, without extension
    fileName: {type: String, required: true},
    // the date of the data, under the title of the PNG
    subtitle: {type: String, default: ''},
    // the column of the labels in the CSV
    labelColumn: {type: String, default: 'label'},
  },

  methods: {
    downloadPng () {
      const link = document.createElement('a')
      link.setAttribute('href', this.$refs.chart.toPng({subtitle: this.subtitle}))
      link.setAttribute('download', `${this.fileName}.png`)
      document.body.appendChild(link)
      link.click()
      link.remove()
    },

    downloadCsv () {
      downloadObjectAsCsv(csvRows(this.data.labels, this.data.datasets, this.labelColumn), this.fileName)
    },
  },
}
</script>
