import { round2 } from './money.ts'

export type TaxMode = 'quick' | 'precise'

export interface MonthlyBracket {
  maxMonthly: number | null
  rate: number
  quickDeduction: number
}

export interface AnnualBracket {
  maxIncome: number | null
  rate: number
  quickDeduction: number
}

export interface ZoneConfig {
  min: number
  max: number
  threshold: number
}

export interface ExcessOption {
  id: string
  label: string
}

export interface TaxRules {
  mode: TaxMode
  basicDeduction: number
  separateBrackets: MonthlyBracket[]
  annualBrackets: AnnualBracket[]
  deadZones: ZoneConfig[]
  excessOptions: ExcessOption[]
  excessOptionId: string
  budgetLimit: number | null
  deadZoneTolerance: number
}

export const RULES_PERIOD_NOTE = '默认税率按现行综合所得税率，执行至 2027 年底。'
export const DISCLAIMER = '本工具仅作现行税法口径测算参考'

const STORAGE_KEY = 'nianzhongjiang-rules-v1'

export const DEFAULT_RULES: TaxRules = {
  mode: 'quick',
  basicDeduction: 60000,
  separateBrackets: [
    { maxMonthly: 3000, rate: 0.03, quickDeduction: 0 },
    { maxMonthly: 12000, rate: 0.1, quickDeduction: 210 },
    { maxMonthly: 25000, rate: 0.2, quickDeduction: 1410 },
    { maxMonthly: 35000, rate: 0.25, quickDeduction: 2660 },
    { maxMonthly: 55000, rate: 0.3, quickDeduction: 4410 },
    { maxMonthly: 80000, rate: 0.35, quickDeduction: 7160 },
    { maxMonthly: null, rate: 0.45, quickDeduction: 15160 },
  ],
  annualBrackets: [
    { maxIncome: 36000, rate: 0.03, quickDeduction: 0 },
    { maxIncome: 144000, rate: 0.1, quickDeduction: 2520 },
    { maxIncome: 300000, rate: 0.2, quickDeduction: 16920 },
    { maxIncome: 420000, rate: 0.25, quickDeduction: 31920 },
    { maxIncome: 660000, rate: 0.3, quickDeduction: 52920 },
    { maxIncome: 960000, rate: 0.35, quickDeduction: 85920 },
    { maxIncome: null, rate: 0.45, quickDeduction: 181920 },
  ],
  deadZones: [
    { min: 36000.01, max: 38566.67, threshold: 36000 },
    { min: 144000.01, max: 160500, threshold: 144000 },
    { min: 300000.01, max: 318333.33, threshold: 300000 },
    { min: 420000.01, max: 447500, threshold: 420000 },
    { min: 660000.01, max: 706538.46, threshold: 660000 },
    { min: 960000.01, max: 1120000, threshold: 960000 },
  ],
  excessOptions: [
    { id: 'next-salary', label: '转入次月薪资' },
    { id: 'quarter-bonus', label: '拆入季度奖金' },
    { id: 'flex-benefit', label: '折算弹性福利' },
  ],
  excessOptionId: 'next-salary',
  budgetLimit: null,
  deadZoneTolerance: 0,
}

export function excessLabel(rules: TaxRules): string {
  const found = rules.excessOptions.find((item) => item.id === rules.excessOptionId)
  const label = found?.label.trim()
  return label || '转入次月薪资'
}

function finite(value: unknown, fallback: number): number {
  const number = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(number) ? number : fallback
}

function rateOf(value: unknown, fallback: number): number {
  let rate = finite(value, fallback)
  if (rate > 1 && rate <= 100) rate /= 100
  if (rate < 0) return 0
  if (rate > 1) return 1
  return round2(rate * 100) / 100
}

function cloneDefaults(): TaxRules {
  return structuredClone(DEFAULT_RULES)
}

function sanitizeBrackets<T extends { rate: number; quickDeduction: number }>(
  value: unknown,
  fallback: T[],
  readMax: (item: T) => number | null,
  write: (max: number | null, rate: number, quickDeduction: number) => T,
): T[] {
  if (!Array.isArray(value) || value.length === 0) return fallback.map((item) => ({ ...item }))
  const parsed = value.map((item, index) => {
    const source = item && typeof item === 'object' ? (item as Record<string, unknown>) : {}
    const base = fallback[Math.min(index, fallback.length - 1)]
    const rawMax = source.maxMonthly ?? source.maxIncome ?? source.max
    const max = rawMax === null || rawMax === '' || rawMax === undefined ? null : finite(rawMax, readMax(base) ?? 0)
    return write(max, rateOf(source.rate, base.rate), Math.max(0, finite(source.quickDeduction, base.quickDeduction)))
  })
  const open = parsed.filter((item) => readMax(item) === null)
  const bounded = parsed
    .filter((item) => readMax(item) !== null)
    .sort((left, right) => (readMax(left) ?? 0) - (readMax(right) ?? 0))
  const lastOpen = open.at(-1) ?? write(null, fallback.at(-1)?.rate ?? 0.45, fallback.at(-1)?.quickDeduction ?? 0)
  return [...bounded, lastOpen]
}

function sanitizeZones(value: unknown): ZoneConfig[] {
  if (!Array.isArray(value) || value.length === 0) return DEFAULT_RULES.deadZones.map((zone) => ({ ...zone }))
  return value.map((item, index) => {
    const source = item && typeof item === 'object' ? (item as Record<string, unknown>) : {}
    const base = DEFAULT_RULES.deadZones[Math.min(index, DEFAULT_RULES.deadZones.length - 1)]
    let min = finite(source.min, base.min)
    let max = finite(source.max, base.max)
    if (min > max) [min, max] = [max, min]
    return { min, max, threshold: finite(source.threshold, base.threshold) }
  })
}

/** 六档上界由月度税率和速算扣除数决定，不单独保存过期上界。 */
export function recomputeDeadZones(brackets: readonly MonthlyBracket[]): ZoneConfig[] {
  const sorted = [...brackets].sort((left, right) => {
    if (left.maxMonthly === null) return 1
    if (right.maxMonthly === null) return -1
    return left.maxMonthly - right.maxMonthly
  })
  const zones: ZoneConfig[] = []
  for (let index = 0; index < sorted.length - 1; index += 1) {
    const current = sorted[index]
    const next = sorted[index + 1]
    if (current.maxMonthly === null) continue
    const threshold = round2(current.maxMonthly * 12)
    const takeHomeAtThreshold = threshold * (1 - current.rate) + current.quickDeduction
    const remain = 1 - next.rate
    if (!(remain > 0)) continue
    zones.push({
      threshold,
      min: round2(threshold + 0.01),
      max: round2((takeHomeAtThreshold - next.quickDeduction) / remain),
    })
  }
  return zones
}

export function importRules(input: unknown): TaxRules {
  const clean = sanitizeRules(input)
  return { ...clean, deadZones: recomputeDeadZones(clean.separateBrackets) }
}

export function sanitizeRules(input: unknown): TaxRules {
  const base = cloneDefaults()
  if (!input || typeof input !== 'object') return base
  const source = input as Record<string, unknown>
  const mode = source.mode === 'precise' ? 'precise' : 'quick'
  const excessOptions = Array.isArray(source.excessOptions)
    ? source.excessOptions.slice(0, 6).map((item, index) => {
        const row = item && typeof item === 'object' ? (item as Record<string, unknown>) : {}
        const fallback = base.excessOptions[index] ?? { id: `custom-${index + 1}`, label: '其他安排' }
        const id = typeof row.id === 'string' && row.id.trim() ? row.id.trim() : fallback.id
        const label = typeof row.label === 'string' ? row.label.trim() : fallback.label
        return { id, label: label || fallback.label }
      })
    : base.excessOptions
  const options = excessOptions.length > 0 ? excessOptions : base.excessOptions
  const requested = typeof source.excessOptionId === 'string' ? source.excessOptionId : base.excessOptionId
  const budgetRaw = source.budgetLimit
  const budgetLimit =
    budgetRaw === null || budgetRaw === '' || budgetRaw === undefined
      ? null
      : Math.max(0, finite(budgetRaw, 0))
  return {
    mode,
    basicDeduction: Math.max(0, finite(source.basicDeduction, base.basicDeduction)),
    separateBrackets: sanitizeBrackets(
      source.separateBrackets,
      base.separateBrackets,
      (item) => item.maxMonthly,
      (maxMonthly, rate, quickDeduction) => ({ maxMonthly, rate, quickDeduction }),
    ),
    annualBrackets: sanitizeBrackets(
      source.annualBrackets,
      base.annualBrackets,
      (item) => item.maxIncome,
      (maxIncome, rate, quickDeduction) => ({ maxIncome, rate, quickDeduction }),
    ),
    deadZones: sanitizeZones(source.deadZones),
    excessOptions: options,
    excessOptionId: options.some((item) => item.id === requested) ? requested : options[0].id,
    budgetLimit,
    deadZoneTolerance: Math.max(0, finite(source.deadZoneTolerance, 0)),
  }
}

export function loadRules(): TaxRules {
  if (typeof localStorage === 'undefined') return cloneDefaults()
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return cloneDefaults()
    return importRules(JSON.parse(raw))
  } catch {
    return cloneDefaults()
  }
}

export function saveRules(rules: TaxRules): void {
  if (typeof localStorage === 'undefined') return
  localStorage.setItem(STORAGE_KEY, JSON.stringify(sanitizeRules(rules)))
}

export function clearStoredRules(): void {
  if (typeof localStorage === 'undefined') return
  localStorage.removeItem(STORAGE_KEY)
}
