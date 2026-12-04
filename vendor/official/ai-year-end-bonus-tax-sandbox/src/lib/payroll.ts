import { formatNumber } from './format.ts'
import { normalizeBonus, normalizeMoney, parseMoney, round2 } from './money.ts'
import { DEFAULT_RULES, type TaxRules } from './rules.ts'
import {
  findDeadZone,
  shortfallVersusThreshold,
  statusOf,
  toPlan,
  type PitStatus,
  type PlanView,
  type TaxMethod,
} from './tax.ts'

export interface SpecialBreakdown {
  children: number
  education: number
  mortgage: number
  rent: number
  elder: number
  infant: number
  pension: number
}

export interface EmployeeInput {
  id: string
  name: string
  department: string
  role: string
  monthlySalary: number
  annualTaxableIncome: number
  bonus: number
  annualGross?: number | null
  socialInsurance?: number | null
  specialAdditional?: number | null
  specialBreakdown?: SpecialBreakdown | null
  prepaidTax?: number | null
  locked?: boolean
}

export interface PersonRecord extends EmployeeInput {
  originBonus: number
  method: TaxMethod
  annualGross: number | null
  socialInsurance: number | null
  specialAdditional: number | null
  specialBreakdown: SpecialBreakdown | null
  prepaidTax: number | null
  locked: boolean
}

function emptyBreakdown(): SpecialBreakdown {
  return { children: 0, education: 0, mortgage: 0, rent: 0, elder: 0, infant: 0, pension: 0 }
}

export function breakdownSum(breakdown: SpecialBreakdown): number {
  return round2(
    breakdown.children +
      breakdown.education +
      breakdown.mortgage +
      breakdown.rent +
      breakdown.elder +
      breakdown.infant +
      breakdown.pension,
  )
}

export function effectiveSpecial(person: Pick<PersonRecord, 'specialAdditional' | 'specialBreakdown'>): number {
  if (person.specialBreakdown) return breakdownSum(person.specialBreakdown)
  return person.specialAdditional ?? 0
}

/** 精确模式：年应发工资 − 基本减除费用 − 个人社保公积金 − 专项附加扣除。结果可以为负。 */
export function computedTaxable(person: Pick<PersonRecord, 'annualGross' | 'socialInsurance' | 'specialAdditional' | 'specialBreakdown'>, rules: TaxRules): number | null {
  if (person.annualGross === null || person.annualGross === undefined) return null
  return round2(person.annualGross - rules.basicDeduction - (person.socialInsurance ?? 0) - effectiveSpecial(person))
}

export function effectiveTaxable(person: PersonRecord, rules: TaxRules): number {
  if (rules.mode === 'precise') {
    const computed = computedTaxable(person, rules)
    if (computed !== null) return computed
  }
  return person.annualTaxableIncome
}

export function createRoster(inputs: readonly EmployeeInput[]): PersonRecord[] {
  return inputs.map((input) => {
    const bonus = normalizeBonus(input.bonus)
    return {
      id: input.id,
      name: input.name.trim() || '未命名',
      department: input.department.trim() || '未填写',
      role: input.role.trim() || '未填写',
      monthlySalary: Math.max(0, normalizeMoney(input.monthlySalary)),
      annualTaxableIncome: normalizeMoney(input.annualTaxableIncome),
      bonus,
      originBonus: bonus,
      annualGross: input.annualGross === null || input.annualGross === undefined ? null : normalizeMoney(input.annualGross),
      socialInsurance:
        input.socialInsurance === null || input.socialInsurance === undefined
          ? null
          : Math.max(0, normalizeMoney(input.socialInsurance)),
      specialAdditional:
        input.specialAdditional === null || input.specialAdditional === undefined
          ? null
          : Math.max(0, normalizeMoney(input.specialAdditional)),
      specialBreakdown: input.specialBreakdown ? { ...emptyBreakdown(), ...input.specialBreakdown } : null,
      prepaidTax:
        input.prepaidTax === null || input.prepaidTax === undefined ? null : Math.max(0, normalizeMoney(input.prepaidTax)),
      locked: Boolean(input.locked),
      method: 'separate',
    }
  })
}

export function resetRoster(people: readonly PersonRecord[]): PersonRecord[] {
  return people.map((person) => ({ ...person, bonus: person.originBonus, method: 'separate', locked: false }))
}

export function updateBonus(people: readonly PersonRecord[], id: string, bonus: number): PersonRecord[] {
  const nextBonus = normalizeBonus(bonus)
  return people.map((person) =>
    person.id === id ? { ...person, bonus: nextBonus, method: 'separate' } : person,
  )
}

export function setLocked(people: readonly PersonRecord[], id: string, locked: boolean): PersonRecord[] {
  return people.map((person) => (person.id === id ? { ...person, locked } : person))
}

function holdPlan(bonus: number, annualTaxableIncome: number, rules: TaxRules, advice: string): PlanView {
  const kept = toPlan(bonus, annualTaxableIncome, 'suggest', rules)
  const sliceBonus = kept.beforeBonus
  return {
    ...kept,
    afterBonus: sliceBonus,
    excess: 0,
    method: 'separate',
    taxAfter: kept.taxBefore,
    takeHomeAfter: kept.takeHomeBefore,
    extraTakeHome: 0,
    taxSaved: 0,
    advice,
  }
}

export function isSoftDead(person: PersonRecord, rules: TaxRules): boolean {
  if (person.locked) return false
  const taxable = effectiveTaxable(person, rules)
  if (statusOf(person.bonus, taxable, rules) !== 'dead') return false
  return shortfallVersusThreshold(person.bonus, rules) < rules.deadZoneTolerance
}

export function isAlertDead(person: PersonRecord, rules: TaxRules): boolean {
  if (person.locked) return false
  const taxable = effectiveTaxable(person, rules)
  if (statusOf(person.bonus, taxable, rules) !== 'dead') return false
  return shortfallVersusThreshold(person.bonus, rules) >= rules.deadZoneTolerance
}

/** 表上仍显示朱红「踩盲区」。锁定的人只要还在盲区里，也算在内。 */
export function showsCrimsonPit(person: PersonRecord, rules: TaxRules): boolean {
  const taxable = effectiveTaxable(person, rules)
  if (statusOf(person.bonus, taxable, rules) !== 'dead') return false
  if (person.locked) return true
  return shortfallVersusThreshold(person.bonus, rules) >= rules.deadZoneTolerance
}

/** 失焦后才采用输入。空着或认不出的内容保持原奖金，避免把写到一半的数字存下去。 */
export function bonusFromConfirmedText(text: string, currentBonus: number): number {
  const trimmed = text.trim()
  if (!trimmed) return currentBonus
  const parsed = parseMoney(trimmed)
  if (parsed === null || parsed < 0) return currentBonus
  return parsed
}

/** Escape 放弃未完成的输入，立即回到编辑前的奖金。 */
export function resolveBonusEdit(
  action: 'escape' | 'blur',
  draft: string,
  currentBonus: number,
): { bonus: number; text: string } {
  if (action === 'escape') return { bonus: currentBonus, text: String(currentBonus) }
  const bonus = bonusFromConfirmedText(draft, currentBonus)
  return { bonus, text: String(bonus) }
}

/** KPI 与明细汇总共用这一组数字，避免两处各算各的。 */
export function kpiFigures(
  people: readonly PersonRecord[],
  applied: Readonly<Record<string, PlanView>> = {},
  rules: TaxRules = DEFAULT_RULES,
): { deadCount: number; totalBonus: number; wasted: number; taxSaved: number; tablePitCount: number } {
  const summary = summarize(people, applied, rules)
  return {
    deadCount: summary.deadCount,
    totalBonus: summary.totalBonus,
    wasted: summary.wasted,
    taxSaved: summary.taxSaved,
    tablePitCount: people.filter((person) => showsCrimsonPit(person, rules)).length,
  }
}

export function visiblePeople(
  people: readonly PersonRecord[],
  onlyPit: boolean,
  editingId: string | null,
  rules: TaxRules = DEFAULT_RULES,
): PersonRecord[] {
  return displayOrder(people, rules).filter((person) => {
    if (!onlyPit || person.id === editingId) return true
    return statusOf(person.bonus, effectiveTaxable(person, rules), rules) === 'dead'
  })
}

export function proposal(person: PersonRecord, rules: TaxRules, tense: 'suggest' | 'done'): PlanView {
  const taxable = effectiveTaxable(person, rules)
  if (person.locked) return holdPlan(person.bonus, taxable, rules, '已锁定，特批不参与一键调优')
  if (isSoftDead(person, rules)) {
    const shortfall = shortfallVersusThreshold(person.bonus, rules)
    return holdPlan(person.bonus, taxable, rules, `少到手 ${formatNumber(shortfall)} 元，低于容忍阈值，建议维持`)
  }
  return toPlan(person.bonus, taxable, tense, rules)
}

export function optimizeRoster(
  people: readonly PersonRecord[],
  previous: Readonly<Record<string, PlanView>> = {},
  rules: TaxRules = DEFAULT_RULES,
): { people: PersonRecord[]; applied: Record<string, PlanView> } {
  const applied: Record<string, PlanView> = {}
  const next = people.map((person) => {
    if (person.locked || isSoftDead(person, rules)) {
      applied[person.id] = proposal(person, rules, 'done')
      return { ...person }
    }
    const plan = proposal(person, rules, 'done')
    const unchanged = Math.abs(plan.afterBonus - person.bonus) <= 0.009 && plan.method === person.method
    if (unchanged && previous[person.id]) {
      applied[person.id] = previous[person.id]
      return { ...person }
    }
    applied[person.id] = plan
    return { ...person, bonus: plan.afterBonus, method: plan.method }
  })
  return { people: next, applied }
}

export function rowPlan(person: PersonRecord, applied: PlanView | undefined, rules: TaxRules = DEFAULT_RULES): PlanView {
  if (person.locked || isSoftDead(person, rules)) return proposal(person, rules, applied ? 'done' : 'suggest')
  return applied ?? proposal(person, rules, 'suggest')
}

export function canOptimize(people: readonly PersonRecord[], rules: TaxRules = DEFAULT_RULES): boolean {
  return people.some((person) => {
    if (person.locked || isSoftDead(person, rules)) return false
    const plan = proposal(person, rules, 'suggest')
    return Math.abs(plan.afterBonus - person.bonus) > 0.009 || plan.method !== person.method
  })
}

export interface Summary {
  headcount: number
  totalBonus: number
  deadCount: number
  softCount: number
  lockedCount: number
  lockedInZoneCount: number
  mergeCount: number
  safeCount: number
  missingPreciseCount: number
  wasted: number
  worst: { name: string; bonus: number; threshold: number; shortfall: number } | null
  taxSaved: number
  extraTakeHome: number
  budgetSaved: number
  optimizedCount: number
  overBudget: number | null
}

export function summarize(
  people: readonly PersonRecord[],
  applied: Readonly<Record<string, PlanView>>,
  rules: TaxRules = DEFAULT_RULES,
): Summary {
  let totalBonus = 0
  let deadCount = 0
  let softCount = 0
  let lockedCount = 0
  let lockedInZoneCount = 0
  let mergeCount = 0
  let safeCount = 0
  let missingPreciseCount = 0
  let wasted = 0
  let worst: Summary['worst'] = null
  let taxSaved = 0
  let extraTakeHome = 0
  let budgetSaved = 0
  let optimizedCount = 0

  for (const person of people) {
    totalBonus = round2(totalBonus + person.bonus)
    const taxable = effectiveTaxable(person, rules)
    const status = statusOf(person.bonus, taxable, rules)
    if (rules.mode === 'precise' && person.annualGross === null) missingPreciseCount += 1
    if (person.locked) lockedCount += 1
    if (showsCrimsonPit(person, rules)) {
      deadCount += 1
      if (person.locked) lockedInZoneCount += 1
      const shortfall = shortfallVersusThreshold(person.bonus, rules)
      wasted = round2(wasted + shortfall)
      const zone = findDeadZone(person.bonus, rules)
      if (
        zone &&
        (!worst || shortfall > worst.shortfall || (shortfall === worst.shortfall && person.bonus < worst.bonus))
      ) {
        worst = { name: person.name, bonus: person.bonus, threshold: zone.threshold, shortfall }
      }
    } else if (isSoftDead(person, rules)) softCount += 1
    else if (!person.locked && status === 'merge') mergeCount += 1
    else if (!person.locked) safeCount += 1
    const plan = rowPlan(person, applied[person.id], rules)
    taxSaved = round2(taxSaved + plan.taxSaved)
    extraTakeHome = round2(extraTakeHome + plan.extraTakeHome)
    budgetSaved = round2(budgetSaved + plan.excess)
    if (applied[person.id]) optimizedCount += 1
  }

  const overBudget =
    rules.budgetLimit === null ? null : round2(totalBonus - rules.budgetLimit) > 0 ? round2(totalBonus - rules.budgetLimit) : null

  return {
    headcount: people.length,
    totalBonus,
    deadCount,
    softCount,
    lockedCount,
    lockedInZoneCount,
    mergeCount,
    safeCount,
    missingPreciseCount,
    wasted,
    worst,
    taxSaved,
    extraTakeHome,
    budgetSaved,
    optimizedCount,
    overBudget,
  }
}

export interface DeptBar {
  department: string
  beforeTakeHome: number
  afterTakeHome: number
  taxSaved: number
  extraTakeHome: number
}

export function departmentBars(
  people: readonly PersonRecord[],
  applied: Readonly<Record<string, PlanView>>,
  rules: TaxRules = DEFAULT_RULES,
): DeptBar[] {
  const map = new Map<string, DeptBar>()
  for (const person of people) {
    const plan = rowPlan(person, applied[person.id], rules)
    const current = map.get(person.department) ?? {
      department: person.department,
      beforeTakeHome: 0,
      afterTakeHome: 0,
      taxSaved: 0,
      extraTakeHome: 0,
    }
    current.beforeTakeHome = round2(current.beforeTakeHome + plan.takeHomeBefore)
    current.afterTakeHome = round2(current.afterTakeHome + plan.takeHomeAfter)
    current.taxSaved = round2(current.taxSaved + plan.taxSaved)
    current.extraTakeHome = round2(current.extraTakeHome + plan.extraTakeHome)
    map.set(person.department, current)
  }
  return [...map.values()]
}

function groupRank(person: PersonRecord, rules: TaxRules): number {
  const taxable = effectiveTaxable(person, rules)
  const current = statusOf(person.bonus, taxable, rules)
  const origin = statusOf(person.originBonus, taxable, rules)
  if (current === 'dead' || origin === 'dead') return 0
  if (current === 'merge' || origin === 'merge') return 1
  return 2
}

export function displayOrder(people: readonly PersonRecord[], rules: TaxRules = DEFAULT_RULES): PersonRecord[] {
  return people
    .map((person, index) => ({ person, index }))
    .sort((left, right) => {
      const rank = groupRank(left.person, rules) - groupRank(right.person, rules)
      if (rank !== 0) return rank
      const shortfall =
        shortfallVersusThreshold(right.person.originBonus, rules) -
        shortfallVersusThreshold(left.person.originBonus, rules)
      if (shortfall !== 0) return shortfall
      return left.index - right.index
    })
    .map((item) => item.person)
}

export type { PitStatus, PlanView }
