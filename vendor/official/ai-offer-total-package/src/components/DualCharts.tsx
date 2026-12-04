import type { EChartsCoreOption } from 'echarts/core'
import { useMemo } from 'react'
import type { SchemeMetrics } from '../domain/calc.ts'
import { formatYuan } from '../domain/format.ts'
import type { Band, Person } from '../domain/types.ts'
import { EChart } from './EChart.tsx'

const COLORS = ['#1E3A5F', '#1F8A5B', '#D9822B', '#D94343']

export function DualCharts({
  metrics,
  team,
  grade,
  band,
}: {
  metrics: SchemeMetrics
  team: Person[]
  grade: string
  band: Band
}) {
  const stack = useMemo(() => stackOption(metrics), [metrics])
  const scatter = useMemo(() => scatterOption(metrics, team, grade, band), [metrics, team, grade, band])
  return (
    <section className="grid min-w-0 grid-cols-1 gap-3 lg:grid-cols-2">
      <article className="min-w-0 overflow-hidden rounded-xl border border-line bg-card p-4">
        <h2 className="mb-2 text-base font-semibold">4 年总包结构堆叠柱状图</h2>
        <p className="mb-2 text-sm leading-6">按第 1–4 年拆出固定现金、年终奖、签约奖和股票期权归属价值。</p>
        <EChart option={stack} />
      </article>
      <article className="min-w-0 overflow-hidden rounded-xl border border-line bg-card p-4">
        <h2 className="mb-2 text-base font-semibold">岗位宽带与团队同岗散点/区间定位图</h2>
        <p className="mb-2 text-sm leading-6">红点表示超过 P75 或已倒挂，绿点表示落在可接受区间。横线为 P25 到 P90。</p>
        <EChart option={scatter} />
      </article>
    </section>
  )
}

function stackOption(metrics: SchemeMetrics): EChartsCoreOption {
  const labels = ['第1年', '第2年', '第3年', '第4年']
  const series = [
    { name: '固定现金', pick: (year: SchemeMetrics['years'][number]) => year.fixed },
    { name: '年终奖', pick: (year: SchemeMetrics['years'][number]) => year.bonus },
    { name: '签约奖', pick: (year: SchemeMetrics['years'][number]) => year.signOn },
    { name: '股票期权归属价值', pick: (year: SchemeMetrics['years'][number]) => year.equity },
  ]
  return {
    animation: false,
    textStyle: { color: '#1E3A5F' },
    tooltip: { trigger: 'axis', confine: true, valueFormatter: (value: unknown) => formatYuan(Number(value)) },
    legend: { bottom: 0 },
    grid: { left: 8, right: 8, top: 16, bottom: 64, containLabel: true },
    xAxis: { type: 'category', data: labels },
    yAxis: { type: 'value' },
    series: series.map((item, index) => ({
      name: item.name,
      type: 'bar',
      stack: 'total',
      data: metrics.years.map((year) => item.pick(year)),
      itemStyle: { color: COLORS[index] },
    })),
  }
}

function scatterOption(metrics: SchemeMetrics, team: Person[], grade: string, band: Band): EChartsCoreOption {
  const peers = team.filter((person) => person.grade === grade)
  const names = [...peers.map((person) => person.name), '候选人']
  const alert = metrics.inversionCount > 0 || metrics.aboveP75
  return {
    animation: false,
    textStyle: { color: '#1E3A5F' },
    tooltip: { trigger: 'item', confine: true, valueFormatter: (value: unknown) => formatYuan(Number(value)) },
    grid: { left: 8, right: 16, top: 24, bottom: 32, containLabel: true },
    xAxis: { type: 'category', data: names },
    yAxis: { type: 'value', name: '月薪' },
    series: [
      {
        name: '月薪',
        type: 'scatter',
        data: [
          ...peers.map((person) => ({ value: person.monthly, itemStyle: { color: '#1E3A5F' }, symbolSize: 12 })),
          { value: metrics.monthly, itemStyle: { color: alert ? '#D94343' : '#1F8A5B' }, symbolSize: 18 },
        ],
        markLine: {
          symbol: 'none',
          data: [
            { yAxis: band.p25, name: 'P25', label: { formatter: 'P25' } },
            { yAxis: band.p50, name: 'P50', label: { formatter: 'P50' } },
            { yAxis: band.p75, name: 'P75', label: { formatter: 'P75' } },
            { yAxis: band.p90, name: 'P90', label: { formatter: 'P90' } },
          ],
          lineStyle: { color: '#D9822B' },
        },
      },
    ],
  }
}
