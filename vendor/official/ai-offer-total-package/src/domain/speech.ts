import type { SchemeMetrics } from './calc.ts'
import { SCHEME_META } from './copy.ts'
import { formatPct, formatYuan } from './format.ts'
import type { CompanyMode, SchemeId } from './types.ts'

export function candidateScript(id: SchemeId, metrics: SchemeMetrics, mode: CompanyMode): string {
  const name = SCHEME_META[id].name
  const lines = [
    `${name}：首年稳拿现金 ${formatYuan(metrics.year1Cash)} 元。`,
    `其中固定月薪 ${formatYuan(metrics.monthly)} 元。第 1 年签约奖 ${formatYuan(metrics.years[0].signOn)} 元，年终奖预估 ${formatYuan(metrics.years[0].bonus)} 元。`,
  ]
  if (mode === 'listed') {
    lines.push(`按当前股价情景，第 1 年股票归属价值 ${formatYuan(metrics.year1Equity)} 元，4 年可变现总包 ${formatYuan(metrics.fourYearRealizable)} 元。`)
  } else if (mode === 'startup') {
    lines.push(`按选定退出倍数并扣除行权成本后，4 年期权预期净收益 ${formatYuan(metrics.optionNet)} 元，第 1 年计入 ${formatYuan(metrics.year1Equity)} 元。`)
  } else {
    lines.push(`本方案以现金和福利为主，4 年现金合计 ${formatYuan(metrics.fourYearRealizable)} 元。`)
  }
  lines.push('以上用于沟通准备，最终以书面约定为准。')
  return lines.join('')
}

export function bossSummary(id: SchemeId, metrics: SchemeMetrics): string {
  const name = SCHEME_META[id].name
  const inversion =
    metrics.inversionCount > 0
      ? `同岗倒挂 ${metrics.inversionCount} 人，最高倒挂 ${formatYuan(metrics.inversionMaxGap)} 元/月。`
      : '同岗没有月薪倒挂。'
  return `${name}：候选人首年现金 ${formatYuan(metrics.year1Cash)} 元，年化全口径 ${formatYuan(metrics.year1Total)} 元，公司年度用工成本 ${formatYuan(metrics.employerCost)} 元。${inversion}薪资渗透率 ${formatPct(metrics.penetration, 0)}。${metrics.cashWarning ? '现金占比低于红线。' : '现金占比未低于红线。'}`
}
