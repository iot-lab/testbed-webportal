import {
  csvRows,
  defaultWindow,
  experimentsSeries,
  exportName,
  hourlySeries,
  meanNodesInUse,
  nodesPerExpSeries,
  nodesPeriods,
  periodTotals,
  rollingMean,
  seriesColors,
  summaryMonths,
  usageSeries,
  usersSeries,
  windowFromQuery,
} from '@/statistics'
import { usageSummary } from '../fixtures/usageSummary.mjs'

const summary = usageSummary()
const months = summaryMonths(summary)

describe('statistics', () => {

  it('gives fixed colors to all nodes, M3 and A8, a palette to the others', () => {
    const colors = seriesColors(['m3', 'dwm1001', 'a8', 'nrf52dk'])
    expect(colors.m3).toBe('#2563eb')
    expect(colors.a8).toBe('#16a34a')
    expect(colors.dwm1001).not.toBe(colors.nrf52dk)
  })

  it('opens on the last 5 years, or the whole data when shorter', () => {
    expect(months[0]).toBe('2024-01')
    expect(months[months.length - 1]).toBe('2026-10')
    expect(defaultWindow(months)).toEqual({from: '2024-01', to: '2026-10'})
    const long = Array.from({length: 100}, (_, n) => `m${String(n).padStart(3, '0')}`)
    expect(defaultWindow(long)).toEqual({from: 'm040', to: 'm099'})
  })

  it('reads the window from the query, within the months, in order', () => {
    expect(windowFromQuery(months, {from: '2025-01', to: '2025-06'})).toEqual({from: '2025-01', to: '2025-06'})
    expect(windowFromQuery(months, {from: '2025-06', to: '2025-01'})).toEqual({from: '2025-01', to: '2025-06'})
    expect(windowFromQuery(months, {from: '1999-01'})).toEqual({from: '2024-01', to: '2026-10'})
  })

  it('computes a 12 month mean', () => {
    const values = Array.from({length: 13}, (_, n) => n)
    const mean = rollingMean(values)
    expect(mean[10]).toBeNull()
    expect(mean[11]).toBe(5.5)
    expect(mean[12]).toBe(6.5)
  })

  it('cuts the experiments per month to the window, the mean on the whole series', () => {
    const series = experimentsSeries(summary, {from: '2025-01', to: '2025-03'})
    expect(series.labels).toEqual(['2025-01', '2025-02', '2025-03'])
    expect(series.counts).toEqual([1480, 1520, 1560])
    expect(series.total).toBe(1480 + 1520 + 1560)
    // 2025-01 is the 13th month: mean of 2024-02 to 2025-01
    expect(series.mean[0]).toBe(1040 + 40 * 5.5)
  })

  it('gives the users of the years of the window', () => {
    const series = usersSeries(summary, {from: '2025-06', to: '2026-02'}, ['all', 'm3', 'a8'])
    expect(series.labels).toEqual(['2025', '2026'])
    expect(series.lab).toEqual([70, 40])
    expect(series.other).toEqual([450, 500])
    expect(series.boards).toEqual({m3: [290, 280], a8: [95, 100]})
  })

  it('gives the usage rate or the peak per board type', () => {
    const window = {from: '2026-09', to: '2026-10'}
    const rate = usageSeries(summary, window, ['all', 'm3'])
    expect(rate.labels).toEqual(['2026-09', '2026-10'])
    expect(rate.series.m3).toEqual([6.2, 6.3])
    const peak = usageSeries(summary, window, ['m3'], 'peak_nodes')
    expect(peak.series.m3).toEqual([52, 53])
    expect(meanNodesInUse(6, 200)).toBe(12)
  })

  it('gives the share of the experiments per number of nodes', () => {
    expect(nodesPeriods(summary)).toEqual(['total', 'last 5 years', 'last year', 'last 6 months'])
    const series = nodesPerExpSeries(summary, 'last year', ['m3'])
    expect(series.labels[0]).toBe('1')
    expect(series.series.m3.counts[0]).toBe(75)
    expect(series.series.m3.total).toBe(series.series.m3.counts.reduce((a, b) => a + b, 0))
    expect(series.series.m3.shares.reduce((a, b) => a + b, 0)).toBeCloseTo(100)
  })

  it('gives 24 hourly rates per board type', () => {
    const series = hourlySeries(summary, ['all', 'a8'])
    expect(series.labels[0]).toBe('00:00')
    expect(series.labels).toHaveLength(24)
    expect(series.series.a8[9]).toBe(6)
    expect(series.series.a8[20]).toBe(3)
  })

  it('gives the totals of a period', () => {
    const totals = periodTotals(summary, 'last year')
    expect(totals.all.nbexps).toBe(2000 * 4)
    expect(totals.m3.nbusers).toBe(100 * 3)
  })

  it('names the exported files', () => {
    expect(exportName('usage-rate', {archis: ['m3', 'a8'], window: {from: '2021-11', to: '2026-11'}, dataEnd: '2026-11-22T05:00:00Z'}))
      .toBe('usage-rate_m3-a8_2021-11-to-2026-11_data-2026-11-22.png')
    expect(exportName('nodes-per-experiment', {period: 'last year', dataEnd: '2026-11-22T05:00:00Z'}, 'csv'))
      .toBe('nodes-per-experiment_last-year_data-2026-11-22.csv')
    expect(exportName('users-per-country', {}, '')).toBe('users-per-country')
  })

  it('gives the CSV rows of a chart', () => {
    const rows = csvRows(['2026-01', '2026-02'], [{label: 'm3', data: [1, 2]}, {label: 'a8', data: [3, 4]}], 'month')
    expect(rows).toEqual([{month: '2026-01', m3: 1, a8: 3}, {month: '2026-02', m3: 2, a8: 4}])
  })

})
