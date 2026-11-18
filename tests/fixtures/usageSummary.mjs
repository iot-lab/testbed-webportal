// A usage summary of the testbed manager (GET /statistics/summary) for the
// tests: three board types, January 2024 to October 2026, fictional values
// following simple formulas.

const ARCHIS = ['m3', 'a8', 'dwm1001']
const FLEET = {all: 300, m3: 200, a8: 80, dwm1001: 20}
const PERIODS = ['total', 'last 5 years', 'last year', 'last 6 months']
const BUCKETS = ['1', '2-5', '6-10', '11-20', '21-50', '51-100', '101-200', '>200']

function months () {
  const list = []
  for (let year = 2024; year <= 2026; year++) {
    for (let month = 1; month <= 12; month++) {
      if (year === 2026 && month > 10) {
        break
      }
      list.push(`${year}-${String(month).padStart(2, '0')}`)
    }
  }
  return list
}

export function usageSummary () {
  const monthList = months()
  const series = ['all', ...ARCHIS]
  return {
    version: 1,
    generated: '2026-11-09T05:00:12Z',
    data_end: '2026-10-31T18:00:00Z',
    archis: ARCHIS,
    fleet: FLEET,
    totals: PERIODS.flatMap((period, p) => series.map((archi, a) => ({
      period,
      archi,
      nbexps: (4 - p) * 1000 * (4 - a),
      nbusers: (4 - p) * 50 * (4 - a),
      node_hours: (4 - p) * 20000 * (4 - a),
      nodes_median: 2 + a,
      nodes_max: 100 * (4 - a),
    }))),
    experiments_per_month: monthList.map((month, n) => ({month, nbexps: 1000 + 40 * n})),
    users_per_year: [2024, 2025, 2026].map((year, y) => ({
      year,
      nbusers: 500 + 20 * y,
      lab_users: 100 - 30 * y,
      other_users: 400 + 50 * y,
      m3: 300 - 10 * y,
      a8: 90 + 5 * y,
      dwm1001: 40 + 20 * y,
    })),
    usage_per_month: series.flatMap((archi, a) => monthList.map((month, n) => ({
      month,
      archi,
      node_hours: 1000 * (a + 1) + 10 * n,
      usage_rate: Number((2 + a + n / 10).toFixed(3)),
      peak_nodes: Math.min(FLEET[archi], 10 * (a + 1) + n),
    }))),
    nodes_per_exp: PERIODS.flatMap(period => series.flatMap((archi, a) => BUCKETS.map((bucket, b) => ({
      period,
      archi,
      bucket,
      nbexps: Math.max(0, (8 - b) * 10 - 5 * a),
    })))),
    users_by_continent: [
      {continent: 'Europe', registered: 4000, active_last_year: 300},
      {continent: 'Asia', registered: 2500, active_last_year: 150},
      {continent: 'unknown', registered: 400, active_last_year: 0},
    ],
    users_by_country: [
      {country: 'France', registered: 2000, active_last_year: 240},
      {country: 'India', registered: 1500, active_last_year: 60},
      {country: 'other', registered: 3400, active_last_year: 150},
    ],
    hourly_usage: series.flatMap((archi, a) => Array.from({length: 24}, (_, hour) => ({
      hour,
      archi,
      usage_rate: Number((a + 1 + (hour >= 8 && hour < 18 ? 3 : 0)).toFixed(3)),
    }))),
  }
}
