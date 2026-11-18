// Data of the statistics page: the usage summary of the testbed manager
// (GET /statistics/summary, built once a week) shaped for the charts.

export const ALL_NODES = 'all'

// colors of the series: all nodes grey, M3 blue, A8 green as in the slides,
// the other board types from a palette in the order of the summary
const FIXED_COLORS = {all: '#6b7280', m3: '#2563eb', a8: '#16a34a'}
const PALETTE = ['#d97706', '#7c3aed', '#db2777', '#0891b2', '#92400e', '#65a30d', '#dc2626', '#4f46e5', '#0d9488', '#ca8a04', '#9333ea', '#be123c']

export const LAB_COLOR = '#fbbf24'
export const OTHER_COLOR = '#93c5fd'

export function seriesColors (archis) {
  const colors = {...FIXED_COLORS}
  let next = 0
  for (const archi of archis) {
    if (!colors[archi]) {
      colors[archi] = PALETTE[next % PALETTE.length]
      next += 1
    }
  }
  return colors
}

export function label (archi) {
  return archi === ALL_NODES ? 'all nodes' : archi
}

// months of the summary, oldest first ('2012-09' ... '2026-11')
export function summaryMonths (summary) {
  return summary.experiments_per_month.map(item => item.month)
}

// the default window: the last 5 years of the data
export function defaultWindow (months) {
  const to = months[months.length - 1]
  const from = months[Math.max(0, months.length - 60)]
  return {from, to}
}

// a window read from the query of the page, kept within the months
export function windowFromQuery (months, query) {
  const window = defaultWindow(months)
  const from = months.includes(query.from) ? query.from : window.from
  const to = months.includes(query.to) ? query.to : window.to
  return from <= to ? {from, to} : {from: to, to: from}
}

function inWindow (month, {from, to}) {
  return month >= from && month <= to
}

// mean of the `size` values up to each one (null before `size` values)
export function rollingMean (values, size = 12) {
  return values.map((_, index) => {
    if (index + 1 < size) {
      return null
    }
    const slice = values.slice(index + 1 - size, index + 1)
    return slice.reduce((sum, value) => sum + value, 0) / size
  })
}

// experiments per month in the window, with the mean of the last 12 months
// (computed on the whole series, so that it starts at the first month of
// the window)
export function experimentsSeries (summary, window) {
  const items = summary.experiments_per_month
  const mean = rollingMean(items.map(item => item.nbexps))
  const kept = items.map((item, index) => ({...item, mean: mean[index]})).filter(item => inWindow(item.month, window))
  return {
    labels: kept.map(item => item.month),
    counts: kept.map(item => item.nbexps),
    mean: kept.map(item => item.mean),
    total: kept.reduce((sum, item) => sum + item.nbexps, 0),
  }
}

// users per year in the window (whole years touched by it): users of the
// RIOT lab exercises, the others, and the users of each board type
export function usersSeries (summary, window, archis) {
  const fromYear = Number(window.from.slice(0, 4))
  const toYear = Number(window.to.slice(0, 4))
  const kept = summary.users_per_year.filter(item => item.year >= fromYear && item.year <= toYear)
  const boards = {}
  for (const archi of archis.filter(archi => archi !== ALL_NODES)) {
    boards[archi] = kept.map(item => item[archi] || 0)
  }
  return {
    labels: kept.map(item => String(item.year)),
    lab: kept.map(item => item.lab_users),
    other: kept.map(item => item.other_users),
    total: kept.map(item => item.nbusers),
    boards,
  }
}

// usage rate (percent) or peak of nodes in use per month in the window, a
// series per board type
export function usageSeries (summary, window, archis, metric = 'usage_rate') {
  const byArchi = {}
  for (const item of summary.usage_per_month) {
    if (inWindow(item.month, window)) {
      (byArchi[item.archi] = byArchi[item.archi] || []).push(item)
    }
  }
  const labels = (byArchi[ALL_NODES] || []).map(item => item.month)
  const series = {}
  for (const archi of archis) {
    const items = byArchi[archi] || []
    series[archi] = items.map(item => item[metric])
  }
  return {labels, series}
}

// mean number of nodes in use of a usage rate (percent of the fleet)
export function meanNodesInUse (rate, fleet) {
  return rate * fleet / 100
}

// periods of the nodes per experiment and their buckets, in the order of
// the summary
export function nodesPeriods (summary) {
  return [...new Set(summary.nodes_per_exp.map(item => item.period))]
}

// share (percent) and count of the experiments of each bucket, a series
// per board type, for a period
export function nodesPerExpSeries (summary, period, archis) {
  const items = summary.nodes_per_exp.filter(item => item.period === period)
  const labels = [...new Set(items.map(item => item.bucket))]
  const series = {}
  for (const archi of archis) {
    const counts = labels.map(bucket => {
      const item = items.find(i => i.archi === archi && i.bucket === bucket)
      return item ? item.nbexps : 0
    })
    const total = counts.reduce((sum, count) => sum + count, 0)
    series[archi] = {
      counts,
      shares: counts.map(count => total ? 100 * count / total : 0),
      total,
    }
  }
  return {labels, series}
}

// hourly usage rate (Europe/Paris), a series of 24 values per board type
export function hourlySeries (summary, archis) {
  const labels = Array.from({length: 24}, (_, hour) => `${String(hour).padStart(2, '0')}:00`)
  const series = {}
  for (const archi of archis) {
    const rates = Array(24).fill(0)
    for (const item of summary.hourly_usage) {
      if (item.archi === archi) {
        rates[item.hour] = item.usage_rate
      }
    }
    series[archi] = rates
  }
  return {labels, series}
}

// totals of a period: all nodes and per board type
export function periodTotals (summary, period) {
  const totals = {}
  for (const item of summary.totals) {
    if (item.period === period) {
      totals[item.archi] = item
    }
  }
  return totals
}

// name of an exported file: the chart, its board types, its window or
// period, and the date of the data; no extension when it is empty
export function exportName (chart, {archis = [], window = null, period = null, dataEnd = ''} = {}, extension = 'png') {
  const parts = [chart]
  if (archis.length) {
    parts.push(archis.join('-'))
  }
  if (window) {
    parts.push(`${window.from}-to-${window.to}`)
  }
  if (period) {
    parts.push(period.replace(/\s+/g, '-'))
  }
  if (dataEnd) {
    parts.push(`data-${dataEnd.slice(0, 10)}`)
  }
  return extension ? `${parts.join('_')}.${extension}` : parts.join('_')
}

// rows of the CSV export of a chart: a column for the labels, one per
// dataset
export function csvRows (labels, datasets, labelColumn = 'label') {
  return labels.map((value, index) => {
    const row = {[labelColumn]: value}
    for (const dataset of datasets) {
      row[dataset.label] = dataset.data[index]
    }
    return row
  })
}
