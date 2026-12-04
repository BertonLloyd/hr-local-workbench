import { formatNumber } from './format.ts'
import { normalizeBonus, normalizeMoney, round2, toCents } from './money.ts'
import {
  DEFAULT_RULES,
  excessLabel,
  type AnnualBracket,
  type MonthlyBracket,
  type TaxRules,
} from './rules.ts'

/**
 * 全年一次性奖金单独计税：
 * 税额 = 奖金 × 税率 − 速算扣除数。
 * 税率按「奖金 / 12」对照月度七级税率表。临界点按「不超过」含本数：
 * 恰好 3,000 元/月（奖金恰好 36,000 元）为 3%，超过即为 10%。
 * 速算扣除数用月度表上的 210、1,410 等，不要再乘 12。
 * 税率表和盲区区间来自规则配置，默认是执行至 2027 年底的现行标准。
 */

export type TaxMethod = 'separate' | 'merged'
export type PitStatus = 'dead' | 'merge' | 'safe'
export type AdviceTense = 'suggest' | 'done'

export interface BracketRate {
  rate: number
  quickDeduction: number
}

interface Bracket extends BracketRate {
  maxCents: number | null
}

export interface DeadZone {
  index: number
  min: number
  max: number
  threshold: number
}

export const DEAD_ZONES: readonly DeadZone[] = DEFAULT_RULES.deadZones.map((zone, index) => ({
  index: index + 1,
  ...zone,
}))

export const CLIFF_THRESHOLDS = DEFAULT_RULES.deadZones.map((zone) => zone.threshold)

export const STATUS_LABEL: Record<PitStatus, string> = {
  dead: '踩盲区',
  merge: '建议合并计税',
  safe: '安全',
}

export const METHOD_LABEL: Record<TaxMethod, string> = {
  separate: '单独计税',
  merged: '并入综合所得',
}

function separateTable(rules: TaxRules): Bracket[] {
  return [...rules.separateBrackets]
    .sort((left, right) => compareMax(left.maxMonthly, right.maxMonthly))
    .map((bracket) => ({
      maxCents: bracket.maxMonthly === null ? null : toCents(round2(bracket.maxMonthly * 12)),
      rate: bracket.rate,
      quickDeduction: bracket.quickDeduction,
    }))
}

function annualTable(rules: TaxRules): Bracket[] {
  return [...rules.annualBrackets]
    .sort((left, right) => compareMax(left.maxIncome, right.maxIncome))
    .map((bracket) => ({
      maxCents: bracket.maxIncome === null ? null : toCents(bracket.maxIncome),
      rate: bracket.rate,
      quickDeduction: bracket.quickDeduction,
    }))
}

function compareMax(left: number | null, right: number | null): number {
  if (left === null) return 1
  if (right === null) return -1
  return left - right
}

function pickBracket(cents: number, table: readonly Bracket[]): Bracket {
  for (const bracket of table) {
    if (bracket.maxCents === null || cents <= bracket.maxCents) return bracket
  }
  return table[table.length - 1]
}

export function separateBracket(bonusInput: number, rules: TaxRules = DEFAULT_RULES): BracketRate {
  const bonus = normalizeBonus(bonusInput)
  const bracket = pickBracket(toCents(bonus), separateTable(rules))
  return { rate: bracket.rate, quickDeduction: bracket.quickDeduction }
}

export function annualBracket(incomeInput: number, rules: TaxRules = DEFAULT_RULES): BracketRate {
  const income = Math.max(0, normalizeMoney(incomeInput))
  const bracket = pickBracket(toCents(income), annualTable(rules))
  return { rate: bracket.rate, quickDeduction: bracket.quickDeduction }
}

export interface TaxSlice {
  tax: number
  takeHome: number
  rate: number
  quickDeduction: number
}

export function separateDetail(bonusInput: number, rules: TaxRules = DEFAULT_RULES): TaxSlice {
  const bonus = normalizeBonus(bonusInput)
  const bracket = separateBracket(bonus, rules)
  if (bonus <= 0) {
    return { tax: 0, takeHome: 0, rate: bracket.rate, quickDeduction: bracket.quickDeduction }
  }
  const tax = round2(bonus * bracket.rate - bracket.quickDeduction)
  return {
    tax,
    takeHome: round2(bonus - tax),
    rate: bracket.rate,
    quickDeduction: bracket.quickDeduction,
  }
}

export function separateTax(bonus: number, rules: TaxRules = DEFAULT_RULES): number {
  return separateDetail(bonus, rules).tax
}

export function separateTakeHome(bonus: number, rules: TaxRules = DEFAULT_RULES): number {
  return separateDetail(bonus, rules).takeHome
}

export function annualTax(incomeInput: number, rules: TaxRules = DEFAULT_RULES): number {
  if (!(incomeInput > 0)) return 0
  const income = normalizeMoney(incomeInput)
  if (income <= 0) return 0
  const bracket = annualBracket(income, rules)
  return round2(income * bracket.rate - bracket.quickDeduction)
}

/** 并入综合所得后，奖金本身多出来的税额。年度应纳税所得额可以为负。 */
export function mergedBonusTax(
  annualTaxableIncome: number,
  bonusInput: number,
  rules: TaxRules = DEFAULT_RULES,
): number {
  const bonus = normalizeBonus(bonusInput)
  const base = normalizeMoney(annualTaxableIncome)
  const before = annualTax(base, rules)
  const after = annualTax(normalizeMoney(base + bonus), rules)
  return round2(Math.max(0, after - before))
}

export function findDeadZone(bonusInput: number, rules: TaxRules = DEFAULT_RULES): DeadZone | null {
  const bonus = normalizeBonus(bonusInput)
  if (bonus <= 0) return null
  const cents = toCents(bonus)
  for (let index = 0; index < rules.deadZones.length; index += 1) {
    const zone = rules.deadZones[index]
    if (cents >= toCents(zone.min) && cents <= toCents(zone.max)) {
      return { index: index + 1, min: zone.min, max: zone.max, threshold: zone.threshold }
    }
  }
  return null
}

/** 相对该档安全临界点少到手的金额。不在盲区时为 0。 */
export function shortfallVersusThreshold(bonusInput: number, rules: TaxRules = DEFAULT_RULES): number {
  const zone = findDeadZone(bonusInput, rules)
  if (!zone) return 0
  const gap = round2(separateTakeHome(zone.threshold, rules) - separateTakeHome(bonusInput, rules))
  return gap > 0 ? gap : 0
}

export function statusOf(
  bonusInput: number,
  annualTaxableIncome: number,
  rules: TaxRules = DEFAULT_RULES,
): PitStatus {
  const bonus = normalizeBonus(bonusInput)
  if (findDeadZone(bonus, rules)) return 'dead'
  const separate = separateTax(bonus, rules)
  const merged = mergedBonusTax(annualTaxableIncome, bonus, rules)
  if (round2(separate - merged) >= 0.01) return 'merge'
  return 'safe'
}

export interface PlanView {
  beforeBonus: number
  afterBonus: number
  excess: number
  method: TaxMethod
  taxBefore: number
  taxAfter: number
  takeHomeBefore: number
  takeHomeAfter: number
  extraTakeHome: number
  taxSaved: number
  advice: string
  status: PitStatus
  threshold: number | null
  shortfall: number
}

function buildAdvice(
  plan: Pick<PlanView, 'afterBonus' | 'excess' | 'method' | 'taxSaved'>,
  tense: AdviceTense,
  rules: TaxRules,
): string {
  const handling = excessLabel(rules)
  if (plan.excess > 0.009 && plan.method === 'merged') {
    const head = tense === 'done' ? '已调至' : '调至'
    return `${head} ${formatNumber(plan.afterBonus)}，超出 ${formatNumber(plan.excess)} 元，建议${handling}，并改为并入综合所得计税`
  }
  if (plan.excess > 0.009) {
    const head = tense === 'done' ? '已调至' : '调至'
    return `${head} ${formatNumber(plan.afterBonus)}，超出 ${formatNumber(plan.excess)} 元，建议${handling}`
  }
  if (plan.method === 'merged') {
    const head = tense === 'done' ? '已改为并入综合所得计税' : '建议改为并入综合所得计税'
    return `${head}，少缴个税 ${formatNumber(plan.taxSaved)} 元`
  }
  return tense === 'done' ? '维持原方案，单独计税即可' : '当前不在盲区，单独计税更合适，建议维持'
}

/**
 * 从当前拟发奖金出发给出调整：
 * 盲区内先降到该档临界点，超出部分按所选零头处理方案安排；
 * 再比较临界点（或原奖金）上单独计税与并入综合所得，取税额更低的方式。
 * 「优化前」一律按单独计税，这是年终奖发放的常见原方案。
 */
export function toPlan(
  bonusInput: number,
  annualTaxableIncomeInput: number,
  tense: AdviceTense,
  rules: TaxRules = DEFAULT_RULES,
): PlanView {
  const beforeBonus = normalizeBonus(bonusInput)
  const annualTaxableIncome = normalizeMoney(annualTaxableIncomeInput)
  const before = separateDetail(beforeBonus, rules)
  const zone = findDeadZone(beforeBonus, rules)
  const afterBonus = zone ? zone.threshold : beforeBonus
  const excess = round2(beforeBonus - afterBonus)
  const afterSeparate = separateDetail(afterBonus, rules)
  const mergedTax = mergedBonusTax(annualTaxableIncome, afterBonus, rules)
  const method: TaxMethod = round2(afterSeparate.tax - mergedTax) >= 0.01 ? 'merged' : 'separate'
  const taxAfter = method === 'merged' ? mergedTax : afterSeparate.tax
  const takeHomeAfter = round2(afterBonus - taxAfter)
  const taxSaved = round2(before.tax - taxAfter)
  const extraTakeHome = round2(takeHomeAfter - before.takeHome)
  return {
    beforeBonus,
    afterBonus,
    excess,
    method,
    taxBefore: before.tax,
    taxAfter,
    takeHomeBefore: before.takeHome,
    takeHomeAfter,
    extraTakeHome,
    taxSaved,
    advice: buildAdvice({ afterBonus, excess, method, taxSaved }, tense, rules),
    status: statusOf(beforeBonus, annualTaxableIncome, rules),
    threshold: zone?.threshold ?? null,
    shortfall: shortfallVersusThreshold(beforeBonus, rules),
  }
}

export function separateCurve(maxBonus: number, rules: TaxRules = DEFAULT_RULES): Array<[number, number]> {
  const max = Math.max(36000, normalizeBonus(maxBonus))
  const cliffs = rules.deadZones
    .map((zone) => zone.threshold)
    .filter((threshold) => threshold > 0 && threshold < max)
    .sort((left, right) => left - right)
  const stops = [0, ...cliffs, max]
  const points: Array<[number, number]> = []
  for (let index = 0; index < stops.length - 1; index += 1) {
    const start = stops[index]
    const end = stops[index + 1]
    const left = index === 0 ? start : normalizeMoney(start + 0.01)
    const steps = 18
    for (let step = 0; step <= steps; step += 1) {
      const x = step === steps ? end : normalizeMoney(left + ((end - left) * step) / steps)
      points.push([x, separateTakeHome(x, rules)])
    }
  }
  return points
}

export { recomputeDeadZones } from './rules.ts'

/** 断崖图上红点的坐标：横轴是税前奖金本身，纵轴是单独计税后的到手。 */
export function cliffDotPosition(bonus: number, rules: TaxRules = DEFAULT_RULES): { x: number; y: number } | null {
  if (!findDeadZone(bonus, rules)) return null
  const x = normalizeBonus(bonus)
  return { x, y: separateTakeHome(x, rules) }
}

export function fullAxisMax(bonuses: readonly number[], rules: TaxRules = DEFAULT_RULES): number {
  const zonePeak = rules.deadZones.reduce((peak, zone) => Math.max(peak, zone.max), 0)
  const peak = Math.max(1_200_000, zonePeak, ...bonuses, 0)
  return Math.ceil((peak * 1.04) / 10000) * 10000
}

export function worstCaseSentence(worst: { bonus: number; threshold: number; shortfall: number } | null): string {
  if (!worst) return '当前没有人落在盲区'
  if (worst.shortfall <= 0) {
    return `${formatNumber(worst.bonus)}元与${formatNumber(worst.threshold)}元税后到手持平`
  }
  return `${formatNumber(worst.bonus)}元比${formatNumber(worst.threshold)}元少拿${formatNumber(worst.shortfall)}元`
}

export function settlementAmount(
  annualTaxableIncome: number,
  bonus: number,
  method: TaxMethod,
  prepaidTax: number,
  rules: TaxRules = DEFAULT_RULES,
): number {
  const comprehensive = annualTax(annualTaxableIncome, rules)
  const total =
    method === 'merged'
      ? annualTax(normalizeMoney(annualTaxableIncome) + normalizeBonus(bonus), rules)
      : round2(comprehensive + separateTax(bonus, rules))
  return round2(total - normalizeMoney(prepaidTax))
}

export type { AnnualBracket, MonthlyBracket }
