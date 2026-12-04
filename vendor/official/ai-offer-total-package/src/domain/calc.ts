import { roundMoney } from './money.ts'
import type {
  Band,
  CompanyMode,
  ExitMultiple,
  Person,
  QuoteCurrency,
  Rules,
  SchemeId,
  SchemeInput,
  SignOnMode,
  VestId,
} from './types.ts'

export const VEST_PRESETS: Record<Exclude<VestId, 'custom'>, [number, number, number, number]> = {
  even: [0.25, 0.25, 0.25, 0.25],
  back: [0.15, 0.25, 0.3, 0.3],
  cliff: [0.25, 0.25, 0.25, 0.25],
}

export interface YearPoint {
  fixed: number
  bonus: number
  signOn: number
  equity: number
}

export interface SchemeMetrics {
  id: SchemeId
  monthly: number
  year1Cash: number
  year1Equity: number
  year1Total: number
  employerCost: number
  siCost: number
  cashRatio: number
  cashWarning: boolean
  penetration: number
  inHealthZone: boolean
  aboveP75: boolean
  inversionCount: number
  inversionMaxGap: number
  years: [YearPoint, YearPoint, YearPoint, YearPoint]
  fourYearRealizable: number
  optionNet: number
  grantCny: number
}

export interface CalcContext {
  mode: CompanyMode
  grade: string
  band: Band
  team: Person[]
  rules: Rules
  priceScenario: number
  dilution: number
  exitMultiple: ExitMultiple
  valuation: number
  fdShares: number
  cliffYears: number
}

export function fxRate(currency: QuoteCurrency, rules: Rules): number {
  if (currency === 'USD') return rules.usdRate
  if (currency === 'HKD') return rules.hkdRate
  return 1
}

export function vestWeights(scheme: SchemeInput): [number, number, number, number] {
  if (scheme.vestId === 'custom') return scheme.customVest
  return VEST_PRESETS[scheme.vestId]
}

/** 等待期按年。填 1 时第 1 年仍按曲线归属；填 2 则第 1 年为 0，漏掉的比例补进等待期结束的那一年。 */
export function applyCliff(weights: [number, number, number, number], cliffYears: number): [number, number, number, number] {
  const cliff = Math.min(4, Math.max(0, Math.round(cliffYears)))
  if (cliff <= 1) return [weights[0], weights[1], weights[2], weights[3]]
  const start = cliff - 1
  const next: [number, number, number, number] = [0, 0, 0, 0]
  let skipped = 0
  for (let index = 0; index < 4; index += 1) {
    const weight = weights[index] ?? 0
    if (index < start) skipped += weight
    else next[index] = weight
  }
  next[start] = next[start] + skipped
  return next
}

export function signOnByYear(amount: number, mode: SignOnMode): [number, number, number, number] {
  const total = roundMoney(amount)
  if (mode === 'once') return [total, 0, 0, 0]
  const first = roundMoney(total / 2)
  return [first, roundMoney(total - first), 0, 0]
}

export function fixedAnnual(monthly: number, payMonths: number, allowanceMonthly: number): number {
  return roundMoney(monthly * payMonths + allowanceMonthly * 12)
}

export function listedGrantCny(scheme: SchemeInput, rules: Rules): number {
  const raw = scheme.equityMode === 'shares' ? scheme.grantShares * scheme.sharePrice : scheme.grantValue
  return roundMoney(raw * fxRate(scheme.quoteCurrency, rules))
}

export function startupOptionNet(
  scheme: SchemeInput,
  valuation: number,
  fdShares: number,
  dilution: number,
  multiple: number,
): number {
  const ownership = scheme.ownershipPct > 0 ? scheme.ownershipPct : fdShares > 0 ? scheme.optionShares / fdShares : 0
  const kept = Math.max(0, 1 - dilution)
  const gross = ownership * kept * valuation * multiple
  const exercise = Math.max(0, scheme.optionShares) * Math.max(0, scheme.strike)
  return roundMoney(Math.max(0, gross - exercise))
}

export interface InversionResult {
  count: number
  maxGap: number
}

export function inversionOf(monthly: number, team: Person[], grade: string, tolerance: number): InversionResult {
  const peers = team.filter((person) => person.grade === grade)
  const gaps = peers
    .map((person) => roundMoney(monthly - person.monthly))
    .filter((gap) => gap > tolerance)
  if (gaps.length === 0) return { count: 0, maxGap: 0 }
  return { count: gaps.length, maxGap: Math.max(...gaps) }
}

/** 薪资渗透率 = (拟定月薪 - P25) / (P90 - P25)。 */
export function penetration(monthly: number, band: Band): number {
  const span = band.p90 - band.p25
  if (!(span > 0)) return 0
  return (monthly - band.p25) / span
}

export function inHealthZone(monthly: number, band: Band): boolean {
  return monthly >= band.p50 && monthly <= band.p75
}

function equityByYear(scheme: SchemeInput, context: CalcContext, weights: [number, number, number, number]): {
  years: [number, number, number, number]
  grantCny: number
  optionNet: number
} {
  if (context.mode === 'traditional') {
    return { years: [0, 0, 0, 0], grantCny: 0, optionNet: 0 }
  }
  if (context.mode === 'listed') {
    const grantCny = listedGrantCny(scheme, context.rules)
    const factor = 1 + context.priceScenario
    const years = weights.map((weight) => roundMoney(grantCny * weight * factor)) as [number, number, number, number]
    return { years, grantCny, optionNet: 0 }
  }
  const optionNet = startupOptionNet(scheme, context.valuation, context.fdShares, context.dilution, context.exitMultiple)
  const cliffed = applyCliff(weights, context.cliffYears)
  const years = cliffed.map((weight) => roundMoney(optionNet * weight)) as [number, number, number, number]
  return { years, grantCny: 0, optionNet }
}

export function buildScheme(scheme: SchemeInput, context: CalcContext): SchemeMetrics {
  const fixed = fixedAnnual(scheme.monthly, scheme.payMonths, scheme.allowanceMonthly)
  const bonus = roundMoney(scheme.bonus)
  const signOn = signOnByYear(scheme.signOn, scheme.signOnMode)
  const weights = vestWeights(scheme)
  const equity = equityByYear(scheme, context, weights)
  const years = [0, 1, 2, 3].map((index) => ({
    fixed,
    bonus,
    signOn: signOn[index] ?? 0,
    equity: equity.years[index] ?? 0,
  })) as SchemeMetrics['years']
  const year1Cash = roundMoney(fixed + bonus + years[0].signOn)
  const year1Equity = years[0].equity
  const year1Total = roundMoney(year1Cash + year1Equity)
  const siCost = roundMoney(scheme.monthly * 12 * context.rules.siRate)
  const employerCost = roundMoney(year1Cash + siCost)
  const cashRatio = year1Cash + year1Equity > 0 ? year1Cash / (year1Cash + year1Equity) : 0
  const inversion = inversionOf(scheme.monthly, context.team, context.grade, context.rules.inversionTolerance)
  const fourYearRealizable = roundMoney(
    years.reduce((sum, year) => sum + year.fixed + year.bonus + year.signOn + year.equity, 0),
  )
  return {
    id: scheme.id,
    monthly: scheme.monthly,
    year1Cash,
    year1Equity,
    year1Total,
    employerCost,
    siCost,
    cashRatio,
    cashWarning: context.mode === 'startup' && year1Equity > 0 && cashRatio < context.rules.cashRedLine,
    penetration: penetration(scheme.monthly, context.band),
    inHealthZone: inversion.count === 0 && inHealthZone(scheme.monthly, context.band),
    aboveP75: scheme.monthly > context.band.p75,
    inversionCount: inversion.count,
    inversionMaxGap: inversion.maxGap,
    years,
    fourYearRealizable,
    optionNet: equity.optionNet,
    grantCny: equity.grantCny,
  }
}
