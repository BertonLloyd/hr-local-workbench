import { init, type ECharts, type EChartsCoreOption } from 'echarts'
import { useEffect, useMemo, useRef, useState } from 'react'
import { formatNumber, formatYuan } from '../lib/format.ts'
import { disambiguateMasked } from '../lib/name.ts'
import { departmentBars, effectiveTaxable, type PersonRecord } from '../lib/payroll.ts'
import type { TaxRules } from '../lib/rules.ts'
import {
  cliffDotPosition,
  findDeadZone,
  fullAxisMax,
  separateCurve,
  separateDetail,
  shortfallVersusThreshold,
  statusOf,
  type PlanView,
} from '../lib/tax.ts'

const FONT = '"PingFang SC","Hiragino Sans GB","Noto Sans SC","Microsoft YaHei","WenQuanYi Micro Hei",sans-serif'

function axisWan(value: number): string {
  if (Math.abs(value) >= 10000) {
    const wan = value / 10000
    const text = Number.isInteger(wan) ? String(wan) : wan.toFixed(1).replace(/\.0$/, '')
    return `${text}万`
  }
  return formatNumber(value)
}

function useChart(option: EChartsCoreOption) {
  const ref = useRef<HTMLDivElement>(null)
  const chartRef = useRef<ECharts | null>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const chart = init(el, undefined, { renderer: 'canvas' })
    chartRef.current = chart
    const observer = new ResizeObserver(() => chart.resize())
    observer.observe(el)
    return () => {
      observer.disconnect()
      chart.dispose()
      chartRef.current = null
    }
  }, [])
  useEffect(() => {
    chartRef.current?.setOption(option, { notMerge: true, lazyUpdate: false })
  }, [option])
  return { ref, chartRef }
}

interface Dot {
  value: [number, number]
  name: string
  department: string
  bonus: number
  tax: number
  takeHome: number
  threshold: number
  shortfall: number
  locked: boolean
}

export function Charts({
  people,
  applied,
  rules,
}: {
  people: PersonRecord[]
  applied: Record<string, PlanView>
  rules: TaxRules
}) {
  const [fullRange, setFullRange] = useState(false)
  const maxX = fullRange ? fullAxisMax(people.map((person) => person.bonus), rules) : 200000
  const curve = useMemo(() => separateCurve(maxX, rules).filter(([bonus]) => bonus <= maxX + 0.01), [maxX, rules])
  const nameById = useMemo(() => {
    const labels = disambiguateMasked(people.map((person) => person.name))
    return new Map(people.map((person, index) => [person.id, labels[index] ?? person.name]))
  }, [people])
  const dots = useMemo<Dot[]>(() => {
    return people
      .filter((person) => statusOf(person.bonus, effectiveTaxable(person, rules), rules) === 'dead' && person.bonus <= maxX)
      .map((person) => {
        const detail = separateDetail(person.bonus, rules)
        const zone = findDeadZone(person.bonus, rules)
        const spot = cliffDotPosition(person.bonus, rules)
        return {
          value: [spot?.x ?? person.bonus, spot?.y ?? detail.takeHome] as [number, number],
          name: nameById.get(person.id) ?? person.name,
          department: person.department,
          bonus: spot?.x ?? person.bonus,
          tax: detail.tax,
          takeHome: spot?.y ?? detail.takeHome,
          threshold: zone?.threshold ?? 0,
          shortfall: shortfallVersusThreshold(person.bonus, rules),
          locked: person.locked,
        }
      })
  }, [people, rules, maxX, nameById])

  const cliffOption = useMemo<EChartsCoreOption>(() => {
    const zones = rules.deadZones.filter((zone) => zone.min < maxX)
    return {
      animation: false,
      animationDuration: 0,
      animationDurationUpdate: 0,
      textStyle: { fontFamily: FONT, color: '#1E3A5F' },
      color: ['#1E3A5F', '#D94343'],
      grid: { left: 8, right: 12, top: 36, bottom: 28, containLabel: true },
      legend: { top: 0, textStyle: { color: '#1E3A5F', fontSize: 12 }, data: ['单独计税税后到手', '盲区员工'] },
      tooltip: { show: false },
      xAxis: {
        type: 'value',
        min: 0,
        max: maxX,
        name: '税前年终奖（元）',
        nameLocation: 'middle',
        nameGap: 28,
        axisLabel: { formatter: (value: number) => axisWan(value), color: '#5E6A78', fontSize: 11 },
        splitLine: { show: false },
      },
      yAxis: {
        type: 'value',
        name: '税后到手（元）',
        nameTextStyle: { color: '#5E6A78', fontSize: 11 },
        axisLabel: { formatter: (value: number) => axisWan(value), color: '#5E6A78', fontSize: 11 },
        splitLine: { lineStyle: { color: '#E4DDD2' } },
      },
      series: [
        {
          name: '单独计税税后到手',
          type: 'line',
          showSymbol: false,
          smooth: false,
          data: curve,
          lineStyle: { width: 2.4, color: '#1E3A5F' },
          markArea: {
            silent: true,
            itemStyle: { color: 'rgba(217,67,67,0.08)' },
            data: zones.map((zone) => [{ xAxis: zone.min }, { xAxis: Math.min(zone.max, maxX) }]),
          },
          markLine: {
            silent: true,
            symbol: 'none',
            lineStyle: { type: 'dashed', color: '#1E3A5F', opacity: 0.35 },
            label: { color: '#1E3A5F', fontSize: 10, formatter: (params: { name?: string }) => params.name ?? '' },
            data: zones.map((zone) => ({ xAxis: zone.threshold, name: axisWan(zone.threshold) })),
          },
        },
        {
          name: '盲区员工',
          type: 'scatter',
          data: dots.map((dot) => [dot.bonus, dot.takeHome]),
          symbolSize: fullRange ? 16 : 14,
          z: 10,
          itemStyle: { color: '#D94343', borderColor: '#fff', borderWidth: 2, shadowBlur: 8, shadowColor: 'rgba(217,67,67,0.45)' },
          label: {
            show: fullRange,
            formatter: (params: { data?: number[] }) => axisWan(Number(params.data?.[0] ?? 0)),
            position: 'top',
            color: '#D94343',
            fontSize: 10,
            distance: 4,
          },
          labelLayout: { hideOverlap: true },
        },
      ],
    }
  }, [curve, dots, fullRange, maxX, rules.deadZones])

  const departments = useMemo(() => departmentBars(people, applied, rules), [people, applied, rules])
  const deptOption = useMemo<EChartsCoreOption>(() => {
    return {
      animationDuration: 600,
      textStyle: { fontFamily: FONT, color: '#1E3A5F' },
      color: ['#C4B6A0', '#1E3A5F', '#1F8A5B'],
      grid: { left: 8, right: 12, top: 42, bottom: 24, containLabel: true },
      legend: {
        top: 0,
        textStyle: { color: '#1E3A5F', fontSize: 12 },
        data: ['优化前税后到手', '优化后税后到手', '节税金额'],
      },
      tooltip: {
        trigger: 'axis',
        confine: true,
        backgroundColor: '#fffdfb',
        borderColor: '#E4DDD2',
        textStyle: { color: '#1E3A5F', fontFamily: FONT, fontSize: 13 },
        formatter: (raw: unknown) => {
          const rows = (Array.isArray(raw) ? raw : [raw]) as Array<{ axisValue?: string; data?: number; seriesName?: string }>
          const name = rows[0]?.axisValue ?? ''
          const dept = departments.find((item) => item.department === name)
          if (!dept) return name
          return [
            name,
            `优化前税后到手 ${formatYuan(dept.beforeTakeHome)}`,
            `优化后税后到手 ${formatYuan(dept.afterTakeHome)}`,
            `节税 ${formatYuan(dept.taxSaved)}`,
            `员工多到手 ${formatYuan(dept.extraTakeHome)}`,
          ].join('<br/>')
        },
      },
      xAxis: {
        type: 'category',
        data: departments.map((item) => item.department),
        axisLabel: { color: '#5E6A78', fontSize: 11, interval: 0, rotate: departments.length > 6 ? 30 : 0 },
      },
      yAxis: [
        {
          type: 'value',
          name: '税后到手（元）',
          nameTextStyle: { color: '#5E6A78', fontSize: 11 },
          axisLabel: { formatter: (value: number) => axisWan(value), color: '#5E6A78', fontSize: 11 },
          splitLine: { lineStyle: { color: '#E4DDD2' } },
        },
        {
          type: 'value',
          name: '节税（元）',
          nameTextStyle: { color: '#1F8A5B', fontSize: 11 },
          axisLabel: { formatter: (value: number) => axisWan(value), color: '#1F8A5B', fontSize: 11 },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: '优化前税后到手',
          type: 'bar',
          data: departments.map((item) => item.beforeTakeHome),
          barMaxWidth: 18,
          itemStyle: { color: '#C4B6A0', borderRadius: [3, 3, 0, 0] },
        },
        {
          name: '优化后税后到手',
          type: 'bar',
          data: departments.map((item) => item.afterTakeHome),
          barMaxWidth: 18,
          itemStyle: { color: '#1E3A5F', borderRadius: [3, 3, 0, 0] },
        },
        {
          name: '节税金额',
          type: 'line',
          yAxisIndex: 1,
          data: departments.map((item) => item.taxSaved),
          symbol: 'circle',
          symbolSize: 8,
          lineStyle: { width: 2.4, color: '#1F8A5B' },
          itemStyle: { color: '#1F8A5B' },
        },
      ],
    }
  }, [departments])

  const cliff = useChart(cliffOption)
  const dept = useChart(deptOption)
  const dotsRef = useRef(dots)
  dotsRef.current = dots
  const [hover, setHover] = useState<string>('')
  useEffect(() => {
    const chart = cliff.chartRef.current
    if (!chart) return
    const show = (params: { seriesName?: string; dataIndex?: number; data?: unknown }) => {
      if (params.seriesName === '盲区员工' && params.dataIndex != null) {
        const row = dotsRef.current[params.dataIndex]
        if (!row) return
        setHover(
          `${row.name} · ${row.department}${row.locked ? ' · 已锁定' : ''}：拟发奖金 ${formatNumber(row.bonus)} 元，单独计税 ${formatYuan(row.tax)}，税后到手 ${formatYuan(row.takeHome)}，比 ${formatNumber(row.threshold)} 元少拿 ${formatNumber(row.shortfall)} 元`,
        )
        return
      }
      if (params.seriesName === '单独计税税后到手' && Array.isArray(params.data)) {
        const bonus = Number(params.data[0])
        const takeHome = Number(params.data[1])
        setHover(`税前年终奖 ${formatNumber(bonus)} 元，税后到手 ${formatYuan(takeHome)}`)
      }
    }
    const hide = () => setHover('')
    chart.on('mouseover', show)
    chart.on('mouseout', hide)
    chart.on('globalout', hide)
    return () => {
      chart.off('mouseover', show)
      chart.off('mouseout', hide)
      chart.off('globalout', hide)
    }
  }, [cliffOption, cliff.chartRef])

  return (
    <section className="grid grid-cols-1 gap-4 min-[900px]:grid-cols-2">
      <article className="rounded-2xl border border-line bg-card p-3">
        <div className="mb-2 flex items-start justify-between gap-2">
          <h2 className="text-[16px] font-bold text-navy">年终奖税负断崖折线图</h2>
          <div className="flex shrink-0 gap-1">
            <button
              type="button"
              className={fullRange ? 'range-btn' : 'range-btn range-btn-on'}
              onClick={() => setFullRange(false)}
            >
              0至20万
            </button>
            <button
              type="button"
              className={fullRange ? 'range-btn range-btn-on' : 'range-btn'}
              onClick={() => setFullRange(true)}
            >
              全区间
            </button>
          </div>
        </div>
        <div ref={cliff.ref} className="h-[320px] w-full min-[900px]:h-[380px]" />
        <p className="mt-1 min-h-[2.5rem] text-[12px] leading-relaxed text-navy">
          {hover || '把鼠标放在红点上，说明显示在图的下方，不挡住折线。红点横轴就是税前奖金。'}
        </p>
        <p className="text-[12px] leading-relaxed text-mist">
          折线在临界点处垂直下落，就是多发反少拿的断崖。浅色区域是盲区区间。默认看 0 至 20 万，全区间可看到更高档断崖。
        </p>
      </article>
      <article className="rounded-2xl border border-line bg-card p-3">
        <h2 className="mb-2 text-[16px] font-bold text-navy">各部门预算与节税对比柱状图</h2>
        <div ref={dept.ref} className="h-[320px] w-full min-[900px]:h-[380px]" />
        <p className="mt-1 text-[12px] leading-relaxed text-mist">
          柱子比较优化前后员工税后到手，绿线是可少缴的个税。锁定和低于容忍阈值的员工不计入节税。
        </p>
      </article>
    </section>
  )
}
