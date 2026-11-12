<template>
  <form class="form-inline radio-links" @submit.prevent>
    <div class="input-group input-group-sm mr-2 mb-2" v-if="summaries.length > 1">
      <div class="input-group-prepend"><label class="input-group-text" for="radio-links-radio">Radio</label></div>
      <select id="radio-links-radio" name="radio" class="custom-select" v-model="radio">
        <option v-for="item in summaries" :key="item.radio" :value="item.radio">{{radioLabel(item.radio)}}</option>
      </select>
    </div>
    <div class="input-group input-group-sm mr-2 mb-2">
      <div class="input-group-prepend"><label class="input-group-text" for="radio-links-channel">Channel</label></div>
      <select id="radio-links-channel" name="channel" class="custom-select" v-model="channel">
        <option v-for="item in summary.channels" :key="item" :value="item">{{item}}</option>
      </select>
    </div>
    <div class="input-group input-group-sm mr-2 mb-2">
      <div class="input-group-prepend"><label class="input-group-text" for="radio-links-power">TX power</label></div>
      <select id="radio-links-power" name="power" class="custom-select" v-model="power">
        <option v-for="item in summary.powers" :key="item" :value="item">{{item}} dBm</option>
      </select>
    </div>
    <div class="input-group input-group-sm mr-2 mb-2">
      <div class="input-group-prepend"><label class="input-group-text" for="radio-links-metric">Metric</label></div>
      <select id="radio-links-metric" name="metric" class="custom-select" v-model="metric">
        <option v-for="(item, name) in metrics" :key="name" :value="name">{{item.label}}</option>
      </select>
    </div>
    <div class="input-group input-group-sm mr-2 mb-2">
      <div class="input-group-prepend"><label class="input-group-text" for="radio-links-threshold">At least</label></div>
      <select id="radio-links-threshold" name="threshold" class="custom-select" v-model="threshold">
        <option :value="null">any</option>
        <option v-for="item in thresholds" :key="item" :value="item">{{format(item)}}</option>
      </select>
    </div>
    <div class="input-group input-group-sm mr-2 mb-2">
      <div class="input-group-prepend"><label class="input-group-text" for="radio-links-direction">Direction</label></div>
      <select id="radio-links-direction" name="direction" class="custom-select" v-model="direction">
        <option v-for="(label, name) in directions" :key="name" :value="name">{{label}}</option>
      </select>
    </div>
    <span class="radio-scale mr-3 mb-2" :title="`Color of the ${metrics[value.metric].label} of a link`">
      <span class="radio-scale-end">{{ends[0]}}</span>
      <span class="radio-scale-colors" :style="{backgroundImage: gradient}"></span>
      <span class="radio-scale-end">{{ends[1]}}</span>
    </span>
    <small class="text-muted mb-2">{{dates}}</small>
  </form>
</template>

<script>
import { DIRECTIONS, METRICS, RADIOS, SCALE } from '@/assets/map3d/links'

// a selector that changes one field of the configuration
function field (name) {
  return {
    get () {
      return this.value[name]
    },
    set (value) {
      this.$emit('input', {...this.value, [name]: value})
    },
  }
}

export default {
  name: 'RadioLinksBar',

  props: {
    summaries: {
      // radios measured on the site, the answer to GET /sites/<site>/radio
      type: Array,
      required: true,
    },
    value: {
      // configuration of the links shown, v-model: radio, channel, power,
      // metric, threshold, direction
      type: Object,
      required: true,
    },
  },

  data () {
    return {
      metrics: METRICS,
      directions: DIRECTIONS,
      gradient: `linear-gradient(to right, ${SCALE.join(', ')})`,
    }
  },

  computed: {
    summary () {
      return this.summaries.find(item => item.radio === this.value.radio) || this.summaries[0]
    },
    radio: {
      get () {
        return this.value.radio
      },
      // the channels and powers measured depend on the radio
      set (radio) {
        const summary = this.summaries.find(item => item.radio === radio)
        this.$emit('input', {...this.value, radio, channel: summary.default.channel, power: summary.default.power})
      },
    },
    channel: field('channel'),
    power: field('power'),
    metric: {
      get () {
        return this.value.metric
      },
      // the thresholds are values of the metric
      set (metric) {
        this.$emit('input', {...this.value, metric, threshold: null})
      },
    },
    threshold: field('threshold'),
    direction: field('direction'),
    thresholds () {
      return METRICS[this.value.metric].thresholds
    },
    ends () {
      return METRICS[this.value.metric].domain.map(this.format)
    },
    dates () {
      const oldest = this.summary.oldest.slice(0, 10)
      const date = this.summary.date.slice(0, 10)
      return oldest === date ? `Data of ${date}` : `Data of ${oldest} to ${date}`
    },
  },

  methods: {
    radioLabel (radio) {
      return RADIOS[radio] || radio
    },
    format (value) {
      return METRICS[this.value.metric].format(value)
    },
  },
}
</script>

<style scoped>
.radio-scale {
  display: inline-flex;
  align-items: center;
  font-size: 80%;
}
/* the colors on the background of the map: its strongest end is light */
.radio-scale-colors {
  display: inline-block;
  width: 8rem;
  height: 0.8rem;
  margin: 0 0.4rem;
  border: 2px solid #343a40;
  border-radius: 3px;
}
</style>
