import type { Band, Rules } from './types.ts'

export function defaultRules(): Rules {
  return {
    siRate: 0.32,
    usdRate: 7.2,
    hkdRate: 0.92,
    cashRedLine: 0.6,
    inversionTolerance: 0,
    bands: [
      { grade: 'P8', p25: 30000, p50: 36000, p75: 44000, p90: 56000 },
      { grade: 'M3', p25: 25000, p50: 35000, p75: 50000, p90: 70000 },
      { grade: 'S4', p25: 15000, p50: 18000, p75: 24000, p90: 30000 },
    ],
  }
}

export function cloneRules(rules: Rules): Rules {
  return structuredClone(rules)
}

export function abandonRules(applied: Rules): Rules {
  return cloneRules(applied)
}

export function rulesEqual(left: Rules, right: Rules): boolean {
  return JSON.stringify(left) === JSON.stringify(right)
}

export function bandForGrade(rules: Rules, grade: string): Band | null {
  const row = rules.bands.find((item) => item.grade.trim() === grade.trim())
  if (!row) return null
  return { p25: row.p25, p50: row.p50, p75: row.p75, p90: row.p90 }
}

export function validateRules(rules: Rules): string[] {
  const errors: string[] = []
  if (!(rules.siRate >= 0 && rules.siRate <= 1)) errors.push('五险一金综合附加比例要在 0% 到 100% 之间。')
  if (!(rules.usdRate > 0) || !(rules.hkdRate > 0)) errors.push('汇率要大于 0。')
  if (!(rules.cashRedLine >= 0 && rules.cashRedLine <= 1)) errors.push('现金占比红线要在 0% 到 100% 之间。')
  if (rules.inversionTolerance < 0) errors.push('倒挂容忍阈值不能为负数。')
  for (const row of rules.bands) {
    if (!(row.p90 >= row.p75 && row.p75 >= row.p50 && row.p50 >= row.p25)) {
      errors.push(`${row.grade || '未命名职级'}的宽带要从 P25 到 P90 递增。`)
    }
  }
  return errors
}
