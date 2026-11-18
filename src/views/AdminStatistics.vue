<template>
  <div class="container mt-3 mb-5">
    <h4>Statistics</h4>

    <p v-if="loading"><i class="fa fa-spinner fa-spin fa-fw me-1"></i><i>loading the statistics</i></p>

    <div class="alert alert-info" v-else-if="missing">
      <p>The statistics are built once a week from the experiments of the testbed; they have not been built yet.</p>
      <button type="button" class="btn btn-primary" :disabled="building" @click="build">
        <i class="fa fa-fw" :class="building ? 'fa-spinner fa-spin' : 'fa-rotate'"></i>
        Build them now (about a minute)
      </button>
    </div>

    <div class="alert alert-danger" v-else-if="error">{{error}}</div>

    <template v-else-if="summary">
      <p class="text-body-secondary">
        Experiments up to <b>{{dataEnd}}</b>, computed on {{generated}}.
        Built once a week from the terminated experiments; the usage rates use the nodes of the testbed today.
      </p>

      <div class="row g-3 mb-4">
        <div class="col-md-4" v-for="period in totalPeriods" :key="period.name">
          <div class="card h-100">
            <div class="card-body">
              <h6 class="card-title text-body-secondary">{{period.title}}</h6>
              <p class="mb-0"><b class="fs-4">{{period.all.nbexps | thousands}}</b> experiments</p>
              <p class="mb-0"><b>{{period.all.nbusers | thousands}}</b> users, <b>{{period.all.node_hours | thousands}}</b> node hours</p>
            </div>
          </div>
        </div>
      </div>

      <div class="card mb-4">
        <div class="card-body">
          <div class="row g-3">
            <div class="col-12">
              <div class="small text-body-secondary mb-1">Period of the charts over time</div>
              <period-slider :months="months" :value="window" @input="setWindow"></period-slider>
            </div>
            <div class="col-12">
              <div class="small text-body-secondary mb-1">Board types, most used in the last 12 months first</div>
              <div class="form-check form-check-inline" v-for="archi in allSeries" :key="archi">
                <input class="form-check-input" type="checkbox" :id="`board-${archi}`" :value="archi" v-model="selected">
                <label class="form-check-label" :for="`board-${archi}`">
                  <span class="board-color" :style="{background: colors[archi]}"></span>{{archi | boardLabel}}
                </label>
              </div>
            </div>
          </div>
        </div>
      </div>

      <chart-card title="Users per year" type="bar" :data="usersData" :options="usersOptions"
        :file-name="fileName('users-per-year', {window, archis: boards})" :subtitle="subtitle" label-column="year"
        note="Users who ran an experiment in the year. RIOT lab exercises: users of experiments named riot-*, flash or hello-world (MOOC, training notebooks).">
      </chart-card>

      <chart-card title="Experiments per month" type="bar" :data="experimentsData" :options="experimentsOptions"
        :file-name="fileName('experiments-per-month', {window})" :subtitle="subtitle" label-column="month">
        <template #controls>
          <span class="small text-body-secondary">{{experimentsTotal | thousands}} experiments in the window</span>
        </template>
      </chart-card>

      <chart-card :title="usageMetric === 'usage_rate' ? 'Usage rate per month' : 'Peak of nodes in use per month'" type="line"
        :data="usageData" :options="usageOptions" :file-name="fileName(usageMetric === 'usage_rate' ? 'usage-rate' : 'peak-nodes', {window, archis: selectedSeries})"
        :subtitle="subtitle" label-column="month"
        :note="usageMetric === 'usage_rate' ? 'Node hours used / (nodes x hours of the month).' : 'Most nodes of the board type in use at the same time in the month.'">
        <template #controls>
          <select class="form-select form-select-sm w-auto" v-model="usageMetric" aria-label="Usage measure">
            <option value="usage_rate">usage rate</option>
            <option value="peak_nodes">peak of nodes in use</option>
          </select>
        </template>
      </chart-card>

      <chart-card title="Nodes per experiment" type="bar" :data="nodesData" :options="nodesOptions"
        :file-name="fileName('nodes-per-experiment', {period: nodesPeriod, archis: selectedSeries})" :subtitle="subtitle" label-column="nodes">
        <template #controls>
          <select class="form-select form-select-sm w-auto" v-model="nodesPeriod" aria-label="Period of the nodes per experiment">
            <option v-for="period in periods" :key="period" :value="period">{{period}}</option>
          </select>
        </template>
      </chart-card>

      <chart-card title="Usage per hour of the day" type="line" :data="hourlyData" :options="hourlyOptions"
        :file-name="fileName('hourly-usage', {archis: selectedSeries})" :subtitle="subtitle" label-column="hour"
        note="Last 12 months, Europe/Paris time: node hours used in each hour of the day / (nodes x days).">
      </chart-card>

      <div class="row">
        <div class="col-lg-5">
          <chart-card title="Users per continent" type="bar" :data="continentsData" :options="originOptions(false)"
            :file-name="fileName('users-per-continent')" :subtitle="subtitle" label-column="continent" :height="360">
          </chart-card>
        </div>
        <div class="col-lg-7">
          <chart-card title="Users per country" type="bar" :data="countriesData" :options="originOptions(true)"
            :file-name="fileName('users-per-country')" :subtitle="subtitle" label-column="country" :height="countriesHeight"
            note="The 30 countries with the most registered users; the others and the unknown countries in other.">
          </chart-card>
        </div>
      </div>
    </template>
  </div> <!-- container -->
</template>

<script>
import {iotlab} from '@/rest'
import ChartCard from '@/components/ChartCard'
import PeriodSlider from '@/components/PeriodSlider'
import {
  ALL_NODES, LAB_COLOR, OTHER_COLOR, experimentsSeries, exportName, hourlySeries, label, meanNodesInUse,
  nodesPerExpSeries, nodesPeriods, periodTotals, seriesColors, summaryMonths, usageSeries, usersSeries,
  windowFromQuery,
} from '@/statistics'

const TOTAL_PERIODS = [
  {name: 'total', title: 'Since the start'},
  {name: 'last year', title: 'Last 12 months'},
  {name: 'last 6 months', title: 'Last 6 months'},
]

function formatDate (date) {
  return new Date(date).toLocaleDateString('en-GB', {day: 'numeric', month: 'long', year: 'numeric'})
}

function percentAxis (title) {
  return {beginAtZero: true, title: {display: true, text: title}, ticks: {callback: value => `${value} %`}}
}

export default {
  name: 'AdminStatistics',

  components: {ChartCard, PeriodSlider},

  filters: {
    thousands (value) {
      return Math.round(value).toLocaleString('en-GB')
    },
    boardLabel: label,
  },

  data () {
    return {
      summary: null,
      loading: true,
      missing: false,
      building: false,
      error: '',
      window: {from: '', to: ''},
      selected: [],
      usageMetric: 'usage_rate',
      nodesPeriod: 'last year',
    }
  },

  computed: {
    dataEnd () {
      return formatDate(this.summary.data_end)
    },
    generated () {
      return formatDate(this.summary.generated)
    },
    subtitle () {
      return `FIT IoT-LAB, experiments up to ${this.dataEnd}`
    },
    months () {
      return summaryMonths(this.summary)
    },
    allSeries () {
      return [ALL_NODES, ...this.summary.archis]
    },
    colors () {
      return seriesColors(this.summary.archis)
    },
    // the checked board types, in the order of the summary
    selectedSeries () {
      return this.allSeries.filter(archi => this.selected.includes(archi))
    },
    boards () {
      return this.selectedSeries.filter(archi => archi !== ALL_NODES)
    },
    totalPeriods () {
      return TOTAL_PERIODS.map(period => ({...period, all: periodTotals(this.summary, period.name)[ALL_NODES]}))
        .filter(period => period.all)
    },
    periods () {
      return nodesPeriods(this.summary)
    },

    usersData () {
      const series = usersSeries(this.summary, this.window, this.selectedSeries)
      return {
        labels: series.labels,
        datasets: [
          {label: 'other users', data: series.other, backgroundColor: OTHER_COLOR, stack: 'users', order: 2},
          {label: 'RIOT lab exercises', data: series.lab, backgroundColor: LAB_COLOR, stack: 'users', order: 2},
          ...this.boards.map(archi => ({
            type: 'line', label: `${archi} users`, data: series.boards[archi], stack: archi, order: 1,
            borderColor: this.colors[archi], backgroundColor: this.colors[archi], borderWidth: 2.5,
          })),
        ],
        totals: series.total,
      }
    },
    usersOptions () {
      const totals = this.usersData.totals
      return {
        interaction: {mode: 'index', intersect: false},
        scales: {x: {stacked: true}, y: {stacked: true, beginAtZero: true, title: {display: true, text: 'users'}}},
        plugins: {tooltip: {callbacks: {footer: items => items.length ? `all users: ${totals[items[0].dataIndex]}` : ''}}},
      }
    },

    experimentsSeries () {
      return experimentsSeries(this.summary, this.window)
    },
    experimentsTotal () {
      return this.experimentsSeries.total
    },
    experimentsData () {
      const series = this.experimentsSeries
      return {
        labels: series.labels,
        datasets: [
          {type: 'line', label: '12 month mean', data: series.mean, borderColor: this.colors.m3, backgroundColor: this.colors.m3, borderWidth: 2.5, pointRadius: 0, order: 1},
          {label: 'experiments', data: series.counts, backgroundColor: OTHER_COLOR, order: 2},
        ],
      }
    },
    experimentsOptions () {
      return {
        interaction: {mode: 'index', intersect: false},
        scales: {y: {beginAtZero: true, title: {display: true, text: 'experiments started'}}},
        plugins: {tooltip: {callbacks: {label: item => `${item.dataset.label}: ${Math.round(item.parsed.y).toLocaleString('en-GB')}`}}},
      }
    },

    usageData () {
      const rates = usageSeries(this.summary, this.window, this.selectedSeries, 'usage_rate')
      const peaks = usageSeries(this.summary, this.window, this.selectedSeries, 'peak_nodes')
      const values = this.usageMetric === 'usage_rate' ? rates : peaks
      return {
        labels: values.labels,
        datasets: this.selectedSeries.map(archi => ({
          label: label(archi),
          archi,
          data: values.series[archi],
          rates: rates.series[archi],
          peaks: peaks.series[archi],
          borderColor: this.colors[archi],
          backgroundColor: this.colors[archi],
          borderWidth: archi === 'm3' || archi === 'a8' ? 2.5 : 1.5,
          pointRadius: 0,
        })),
      }
    },
    usageOptions () {
      const fleet = this.summary.fleet
      const rate = this.usageMetric === 'usage_rate'
      return {
        interaction: {mode: 'index', intersect: false},
        scales: {y: rate ? percentAxis('% of the node time') : {beginAtZero: true, title: {display: true, text: 'nodes in use at the same time'}}},
        plugins: {
          tooltip: {
            callbacks: {
              label: item => {
                const {archi, rates, peaks} = item.dataset
                const index = item.dataIndex
                const mean = meanNodesInUse(rates[index], fleet[archi]).toFixed(1)
                return `${item.dataset.label}: ${rates[index].toFixed(2)} %, ${mean} nodes in use on average, peak ${peaks[index]} of ${fleet[archi]}`
              },
            },
          },
        },
      }
    },

    nodesData () {
      const series = nodesPerExpSeries(this.summary, this.nodesPeriod, this.selectedSeries)
      return {
        labels: series.labels,
        datasets: this.selectedSeries.map(archi => ({
          label: label(archi),
          data: series.series[archi].shares,
          counts: series.series[archi].counts,
          total: series.series[archi].total,
          backgroundColor: this.colors[archi],
        })),
      }
    },
    nodesOptions () {
      return {
        interaction: {mode: 'index', intersect: false},
        scales: {
          x: {title: {display: true, text: 'nodes of the board type in the experiment'}},
          y: percentAxis('% of the experiments'),
        },
        plugins: {
          tooltip: {
            callbacks: {
              label: item => {
                const {counts, total} = item.dataset
                return `${item.dataset.label}: ${item.parsed.y.toFixed(1)} % (${counts[item.dataIndex].toLocaleString('en-GB')} of ${total.toLocaleString('en-GB')} experiments)`
              },
            },
          },
        },
      }
    },

    hourlyData () {
      const series = hourlySeries(this.summary, this.selectedSeries)
      return {
        labels: series.labels,
        datasets: this.selectedSeries.map(archi => ({
          label: label(archi),
          archi,
          data: series.series[archi],
          borderColor: this.colors[archi],
          backgroundColor: this.colors[archi],
          borderWidth: archi === 'm3' || archi === 'a8' ? 2.5 : 1.5,
        })),
      }
    },
    hourlyOptions () {
      const fleet = this.summary.fleet
      return {
        interaction: {mode: 'index', intersect: false},
        scales: {x: {title: {display: true, text: 'hour of the day (Europe/Paris)'}}, y: percentAxis('% of the node time')},
        plugins: {
          tooltip: {
            callbacks: {
              label: item => {
                const mean = meanNodesInUse(item.parsed.y, fleet[item.dataset.archi]).toFixed(1)
                return `${item.dataset.label}: ${item.parsed.y.toFixed(2)} %, ${mean} nodes in use on average`
              },
            },
          },
        },
      }
    },

    continentsData () {
      return this.originData(this.summary.users_by_continent, 'continent')
    },
    countriesData () {
      return this.originData(this.summary.users_by_country, 'country')
    },
    countriesHeight () {
      return 80 + 22 * this.summary.users_by_country.length
    },
  },

  async created () {
    try {
      this.load(await iotlab.getStatisticsSummary())
    } catch (err) {
      if (err.response && err.response.status === 404) {
        this.missing = true
      } else {
        this.error = 'The statistics could not be loaded.'
      }
    } finally {
      this.loading = false
    }
  },

  methods: {
    load (summary) {
      this.summary = summary
      this.missing = false
      this.window = windowFromQuery(summaryMonths(summary), this.$route.query)
      this.selected = [ALL_NODES, 'm3', 'a8'].filter(archi => archi === ALL_NODES || summary.archis.includes(archi))
    },

    async build () {
      this.building = true
      try {
        await iotlab.updateStatisticsSummary()
        this.load(await iotlab.getStatisticsSummary())
      } catch (err) {
        this.$notify({text: 'The statistics could not be built', type: 'error'})
      } finally {
        this.building = false
      }
    },

    // the window in the query of the page, so that a view can be shared
    setWindow (window) {
      this.window = window
      const query = {...this.$route.query, from: window.from, to: window.to}
      // vue-router 3 returns a promise (rejected when the query is the same)
      // only in some versions
      const navigation = this.$router.replace({query})
      if (navigation && navigation.catch) {
        navigation.catch(() => {})
      }
    },

    fileName (chart, {window = null, period = null, archis = []} = {}) {
      return exportName(chart, {window, period, archis, dataEnd: this.summary.data_end}, '')
    },

    originData (items, key) {
      return {
        labels: items.map(item => item[key]),
        datasets: [
          {label: 'registered users', data: items.map(item => item.registered), backgroundColor: OTHER_COLOR},
          {label: 'users of the last 12 months', data: items.map(item => item.active_last_year), backgroundColor: this.colors.m3},
        ],
      }
    },

    originOptions (horizontal) {
      return {
        indexAxis: horizontal ? 'y' : 'x',
        interaction: {mode: 'index', intersect: false},
        scales: {[horizontal ? 'x' : 'y']: {beginAtZero: true, title: {display: true, text: 'users'}}},
      }
    },
  },
}
</script>

<style scoped>
.board-color {
  display: inline-block;
  width: 0.75rem;
  height: 0.75rem;
  border-radius: 0.15rem;
  margin-right: 0.3rem;
  vertical-align: -0.05rem;
}
</style>
