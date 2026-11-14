<template>
  <form class="radio-links d-flex flex-column gap-2" data-bs-theme="dark" @submit.prevent>
    <div class="radio-links-header d-flex align-items-center">
      <div class="form-check form-switch m-0 flex-grow-1">
        <input id="radio-links-shown" class="form-check-input" type="checkbox" role="switch" :checked="shown" @change="$emit('shown', $event.target.checked)">
        <label class="form-check-label text-body" for="radio-links-shown">Radio link settings</label>
      </div>
      <button type="button" class="btn btn-sm btn-link text-body py-0 px-1" v-if="shown"
              aria-controls="radio-links-settings" :aria-expanded="String(!folded)"
              :title="folded ? 'Show the settings' : 'Hide the settings'"
              @click="$emit('folded', !folded)">
        <i class="fa fa-fw" :class="folded ? 'fa-chevron-down' : 'fa-chevron-up'" aria-hidden="true"></i>
        <span class="visually-hidden">{{folded ? 'Show the settings' : 'Hide the settings'}}</span>
      </button>
    </div>
    <div id="radio-links-settings" class="d-flex flex-column gap-2" v-if="shown && !folded">
      <div class="input-group input-group-sm" v-if="summaries.length > 1">
        <label class="input-group-text" for="radio-links-radio">Radio</label>
        <select id="radio-links-radio" name="radio" class="form-select" v-model="radio">
          <option v-for="item in summaries" :key="item.radio" :value="item.radio">{{radioLabel(item.radio)}}</option>
        </select>
      </div>
      <div class="input-group input-group-sm">
        <label class="input-group-text" for="radio-links-channel">Channel</label>
        <select id="radio-links-channel" name="channel" class="form-select" v-model="channel">
          <option v-for="item in summary.channels" :key="item" :value="item">{{item}}</option>
        </select>
      </div>
      <div class="input-group input-group-sm">
        <label class="input-group-text" for="radio-links-power">TX power</label>
        <select id="radio-links-power" name="power" class="form-select" v-model="power">
          <option v-for="item in summary.powers" :key="item" :value="item">{{item}} dBm</option>
        </select>
      </div>
      <div class="input-group input-group-sm">
        <label class="input-group-text" for="radio-links-metric">Metric</label>
        <select id="radio-links-metric" name="metric" class="form-select" v-model="metric">
          <option v-for="(item, name) in metrics" :key="name" :value="name">{{item.label}}</option>
        </select>
      </div>
      <div class="input-group input-group-sm">
        <label class="input-group-text" for="radio-links-threshold">At least</label>
        <select id="radio-links-threshold" name="threshold" class="form-select" v-model="threshold">
          <option :value="null">any</option>
          <option v-for="item in thresholds" :key="item" :value="item">{{format(item)}}</option>
        </select>
      </div>
      <div class="input-group input-group-sm">
        <label class="input-group-text" for="radio-links-direction">Direction</label>
        <select id="radio-links-direction" name="direction" class="form-select" v-model="direction">
          <option v-for="(label, name) in directions" :key="name" :value="name">{{label}}</option>
        </select>
      </div>
      <span class="radio-scale text-body" :title="`Color of the ${metrics[value.metric].label} of a link`">
        <span class="radio-scale-end">{{ends[0]}}</span>
        <span class="radio-scale-colors" :style="{backgroundImage: gradient}"></span>
        <span class="radio-scale-end">{{ends[1]}}</span>
      </span>
      <small class="text-body-secondary">{{dates}}</small>
    </div>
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
    shown: {
      // the links drawn on the map, and the settings: the switch of the
      // header, event "shown"
      type: Boolean,
      default: false,
    },
    folded: {
      // the settings hidden under the header, the links still drawn: the
      // button of the header, event "folded"
      type: Boolean,
      default: false,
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
/* the selectors take the mouse even on a bar that lets it through */
.radio-links > *,
#radio-links-settings > * {
  pointer-events: auto;
}
#radio-links-settings {
  pointer-events: none;
}
/* the selectors one under the other, their labels of one width */
.radio-links .input-group-text {
  width: 5.5rem;
}
.radio-scale {
  display: inline-flex;
  align-items: center;
  font-size: 80%;
}
/* the colors as on the map: its strongest end is light */
.radio-scale-colors {
  display: inline-block;
  width: 8rem;
  height: 0.8rem;
  margin: 0 0.4rem;
  border: 1px solid var(--bs-border-color);
  border-radius: 3px;
}
</style>
