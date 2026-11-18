<template>
  <div class="stats-chart" :style="{height: height + 'px'}">
    <canvas ref="canvas" role="img" :aria-label="title"></canvas>
  </div>
</template>

<script>
// A chart of the statistics page: Chart.js used directly (no Vue wrapper,
// so that the Vue 3 migration does not touch it), drawn with the colors of
// the light or dark mode of the page, exported as a PNG for slides.
import { Chart, registerables } from 'chart.js'

Chart.register(...registerables)

// colors of the texts and the grid in each mode of the page
const LIGHT = {text: '#212529', grid: 'rgba(0, 0, 0, 0.1)'}

function pageColors () {
  const style = getComputedStyle(document.documentElement)
  const text = style.getPropertyValue('--bs-body-color').trim()
  const grid = style.getPropertyValue('--bs-border-color-translucent').trim()
  return {text: text || LIGHT.text, grid: grid || LIGHT.grid}
}

// the options of the chart with the colors of the texts and of the grid
function themed (options, colors) {
  const scales = {}
  for (const [name, scale] of Object.entries(options.scales || {})) {
    scales[name] = {
      ...scale,
      ticks: {...(scale.ticks || {}), color: colors.text},
      grid: {...(scale.grid || {}), color: colors.grid},
      title: {...(scale.title || {}), color: colors.text},
    }
  }
  const plugins = options.plugins || {}
  return {
    ...options,
    scales,
    plugins: {
      ...plugins,
      legend: {...(plugins.legend || {}), labels: {...((plugins.legend || {}).labels || {}), color: colors.text}},
      title: {...(plugins.title || {}), color: colors.text},
      subtitle: {...(plugins.subtitle || {}), color: colors.text},
    },
  }
}

// white background of the exported images
const WHITE_BACKGROUND = {
  id: 'whiteBackground',
  beforeDraw (chart) {
    const {ctx, width, height} = chart
    ctx.save()
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, width, height)
    ctx.restore()
  },
}

function copy (data) {
  return {
    labels: [...data.labels],
    datasets: data.datasets.map(dataset => ({...dataset, data: [...dataset.data]})),
  }
}

export default {
  name: 'StatsChart',

  props: {
    type: {type: String, required: true},
    data: {type: Object, required: true},
    options: {type: Object, default: () => ({})},
    title: {type: String, default: ''},
    height: {type: Number, default: 320},
  },

  watch: {
    data () {
      this.update()
    },
    options () {
      this.update()
    },
  },

  mounted () {
    this.chart = new Chart(this.$refs.canvas, {
      type: this.type,
      data: copy(this.data),
      options: this.pageOptions(),
    })
    // redrawn with the colors of the mode when the system changes it
    this.darkMode = window.matchMedia('(prefers-color-scheme: dark)')
    // after the theme script of index.html has set the mode of the page
    this.onModeChange = () => {
      this.$nextTick(() => this.update())
    }
    this.darkMode.addEventListener('change', this.onModeChange)
  },

  beforeDestroy () {
    this.darkMode.removeEventListener('change', this.onModeChange)
    this.chart.destroy()
  },

  methods: {
    pageOptions () {
      return themed({
        responsive: true,
        maintainAspectRatio: false,
        // drawn at once when the system asks for less motion
        animation: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? false : {},
        ...this.options,
      }, pageColors())
    },

    update () {
      this.chart.data = copy(this.data)
      this.chart.options = this.pageOptions()
      this.chart.update()
    },

    // PNG of the chart for slides: drawn off screen at 3 times the size,
    // white background and light colors whatever the mode of the page, the
    // title and the subtitle (the date of the data) in the image
    toPng ({width = 1000, height = 500, title = this.title, subtitle = ''} = {}) {
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const options = themed({
        ...this.options,
        responsive: false,
        animation: false,
        devicePixelRatio: 3,
        plugins: {
          ...(this.options.plugins || {}),
          title: {display: Boolean(title), text: title, font: {size: 18}},
          subtitle: {display: Boolean(subtitle), text: subtitle, padding: {bottom: 10}},
        },
      }, LIGHT)
      const chart = new Chart(canvas, {type: this.type, data: copy(this.data), options, plugins: [WHITE_BACKGROUND]})
      const image = chart.toBase64Image('image/png')
      chart.destroy()
      return image
    },
  },
}
</script>

<style scoped>
.stats-chart {
  position: relative;
  width: 100%;
}
</style>
