<template>
  <div class="period-slider">
    <div class="d-flex justify-content-between small mb-1">
      <span>from <b>{{months[fromIndex]}}</b></span>
      <span>{{count}} month{{count > 1 ? 's' : ''}}</span>
      <span>to <b>{{months[toIndex]}}</b></span>
    </div>
    <div class="period-slider-track">
      <div class="period-slider-range bg-primary" :style="rangeStyle"></div>
      <input type="range" class="period-slider-input" min="0" :max="months.length - 1" step="1"
        :value="fromIndex" aria-label="First month" @input="move('from', $event.target.value)">
      <input type="range" class="period-slider-input" min="0" :max="months.length - 1" step="1"
        :value="toIndex" aria-label="Last month" @input="move('to', $event.target.value)">
    </div>
  </div>
</template>

<script>
// Window of the charts over time: two handles on one track, a step per
// month. v-model: {from: 'YYYY-MM', to: 'YYYY-MM'}
export default {
  name: 'PeriodSlider',

  props: {
    months: {type: Array, required: true},
    value: {type: Object, required: true},
  },

  computed: {
    fromIndex () {
      return Math.max(0, this.months.indexOf(this.value.from))
    },
    toIndex () {
      const index = this.months.indexOf(this.value.to)
      return index < 0 ? this.months.length - 1 : index
    },
    count () {
      return this.toIndex - this.fromIndex + 1
    },
    rangeStyle () {
      const last = Math.max(1, this.months.length - 1)
      return {
        left: `${100 * this.fromIndex / last}%`,
        width: `${100 * (this.toIndex - this.fromIndex) / last}%`,
      }
    },
  },

  methods: {
    // a handle never passes the other one
    move (handle, position) {
      const index = Number(position)
      let from = this.fromIndex
      let to = this.toIndex
      if (handle === 'from') {
        from = Math.min(index, to)
      } else {
        to = Math.max(index, from)
      }
      this.$emit('input', {from: this.months[from], to: this.months[to]})
    },
  },
}
</script>

<style scoped>
.period-slider-track {
  position: relative;
  height: 1.5rem;
}
.period-slider-track::before {
  content: '';
  position: absolute;
  top: 50%;
  left: 0;
  right: 0;
  height: 0.3rem;
  transform: translateY(-50%);
  border-radius: 0.15rem;
  background: var(--bs-secondary-bg);
}
.period-slider-range {
  position: absolute;
  top: 50%;
  height: 0.3rem;
  transform: translateY(-50%);
  border-radius: 0.15rem;
}
/* the two inputs over the same track: only their handles take the pointer */
.period-slider-input {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  margin: 0;
  background: none;
  pointer-events: none;
  -webkit-appearance: none;
  appearance: none;
}
.period-slider-input::-webkit-slider-runnable-track {
  background: none;
}
.period-slider-input::-moz-range-track {
  background: none;
}
.period-slider-input::-webkit-slider-thumb {
  pointer-events: auto;
  -webkit-appearance: none;
  width: 1rem;
  height: 1rem;
  border-radius: 50%;
  background: var(--bs-primary);
  border: 2px solid var(--bs-body-bg);
  cursor: pointer;
}
.period-slider-input::-moz-range-thumb {
  pointer-events: auto;
  width: 1rem;
  height: 1rem;
  border-radius: 50%;
  background: var(--bs-primary);
  border: 2px solid var(--bs-body-bg);
  cursor: pointer;
}
</style>
