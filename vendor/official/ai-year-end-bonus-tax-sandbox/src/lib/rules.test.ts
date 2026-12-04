import { describe, expect, it } from 'vitest'
import { SAMPLE_25 } from '../data/sample25.ts'
import {
  bonusFromConfirmedText,
  canOptimize,
  createRoster,
  effectiveTaxable,
  kpiFigures,
  optimizeRoster,
  resetRoster,
  resolveBonusEdit,
  summarize,
  updateBonus,
  visiblePeople,
} from './payroll.ts'
import { DEFAULT_RULES, excessLabel, importRules, sanitizeRules, type TaxRules } from './rules.ts'
import { cliffDotPosition, findDeadZone, recomputeDeadZones, separateTax, toPlan } from './tax.ts'

function withRules(patch: Partial<TaxRules>): TaxRules {
  return sanitizeRules({ ...DEFAULT_RULES, ...patch })
}

describe('精确模式', () => {
  it('用年应发工资减去基本减除、社保公积金和专项附加扣除', () => {
    const [person] = createRoster([
      {
        id: 'x1',
        name: '测*',
        department: '财务部',
        role: '会计',
        monthlySalary: 10000,
        annualTaxableIncome: 999999,
        bonus: 20000,
        annualGross: 120000,
        socialInsurance: 15000,
        specialAdditional: 12000,
        prepaidTax: 800,
      },
    ])
    const rules = withRules({ mode: 'precise' })
    expect(effectiveTaxable(person, rules)).toBe(33000)
    const plan = toPlan(person.bonus, effectiveTaxable(person, rules), 'suggest', rules)
    expect(plan.method).toBe('separate')
  })

  it('分项扣除优先于合计，所得可以为负并因此适合并入', () => {
    const [person] = createRoster([
      {
        id: 'x2',
        name: '测*',
        department: '市场部',
        role: '助理',
        monthlySalary: 4000,
        annualTaxableIncome: 50000,
        bonus: 10000,
        annualGross: 48000,
        socialInsurance: 6000,
        specialAdditional: 1000,
        specialBreakdown: {
          children: 12000,
          education: 0,
          mortgage: 0,
          rent: 0,
          elder: 6000,
          infant: 0,
          pension: 0,
        },
      },
    ])
    const rules = withRules({ mode: 'precise' })
    expect(effectiveTaxable(person, rules)).toBe(48000 - 60000 - 6000 - 18000)
    const plan = toPlan(10000, effectiveTaxable(person, rules), 'suggest', rules)
    expect(plan.method).toBe('merged')
    expect(plan.taxAfter).toBe(0)
  })

  it('已预缴税额不改变单独与并入的优劣', () => {
    const taxable = -18000
    const without = toPlan(20000, taxable, 'suggest')
    const same = toPlan(20000, taxable, 'suggest')
    expect(without.method).toBe(same.method)
    expect(without.taxSaved).toBe(same.taxSaved)
  })
})

describe('规则如何影响调优', () => {
  it('零头处理文案跟随所选方案', () => {
    const rules = withRules({ excessOptionId: 'quarter-bonus' })
    expect(excessLabel(rules)).toBe('拆入季度奖金')
    expect(toPlan(37500, 220000, 'suggest', rules).advice).toBe('调至 36,000，超出 1,500 元，建议拆入季度奖金')
  })

  it('可以改写方案名称', () => {
    const rules = withRules({
      excessOptions: [
        { id: 'next-salary', label: '计入下月工资' },
        { id: 'quarter-bonus', label: '拆入季度奖金' },
        { id: 'flex-benefit', label: '折算弹性福利' },
      ],
    })
    expect(toPlan(36001, 180000, 'suggest', rules).advice).toContain('建议计入下月工资')
  })

  it('自定义盲区区间会替代默认区间', () => {
    const rules = withRules({ deadZones: [{ min: 100, max: 200, threshold: 80 }] })
    expect(findDeadZone(150, rules)?.threshold).toBe(80)
    expect(findDeadZone(36001, rules)).toBeNull()
  })

  it('自定义税率会改变单独计税结果', () => {
    const rules = withRules({
      separateBrackets: [{ maxMonthly: null, rate: 0.03, quickDeduction: 0 }],
    })
    expect(separateTax(100000, rules)).toBe(3000)
  })

  it('锁定的员工不参与一键调优，损失低于阈值的盲区不计入预警', () => {
    const roster = createRoster(SAMPLE_25).map((person) =>
      person.id === 'p01' ? { ...person, locked: true } : person,
    )
    const tolerant = withRules({ deadZoneTolerance: 1000 })
    const summary = summarize(roster, {}, tolerant)
    expect(summary.lockedCount).toBe(1)
    expect(summary.deadCount).toBe(4)
    expect(summary.lockedInZoneCount).toBe(1)
    expect(summary.softCount).toBe(1)
    const optimized = optimizeRoster(roster, {}, tolerant)
    expect(optimized.people.find((person) => person.id === 'p01')?.bonus).toBe(36500)
    expect(optimized.people.find((person) => person.id === 'p02')?.bonus).toBe(37500)
    expect(optimized.people.find((person) => person.id === 'p03')?.bonus).toBe(144000)
    expect(canOptimize(optimized.people, tolerant)).toBe(false)
  })

  it('锁定后一键调优仍把朱红踩盲区算进人数', () => {
    const roster = createRoster(SAMPLE_25).map((person) =>
      person.id === 'p05' ? { ...person, locked: true } : person,
    )
    const optimized = optimizeRoster(roster)
    const summary = summarize(optimized.people, optimized.applied)
    expect(optimized.people.find((person) => person.id === 'p05')?.bonus).toBe(305000)
    expect(summary.deadCount).toBe(1)
    expect(summary.lockedInZoneCount).toBe(1)
    expect(summary.worst?.bonus).toBe(305000)
  })

  it('筛选时正在编辑的人不会被移出，未完成输入不会改掉原奖金', () => {
    const roster = createRoster(SAMPLE_25)
    expect(visiblePeople(roster, true, 'p03').some((person) => person.id === 'p03')).toBe(true)
    const mistyped = updateBonus(roster, 'p03', 1)
    expect(visiblePeople(mistyped, true, null).some((person) => person.id === 'p03')).toBe(false)
    expect(visiblePeople(mistyped, true, 'p03').some((person) => person.id === 'p03')).toBe(true)
    expect(bonusFromConfirmedText('1.', 145000)).toBe(145000)
    expect(bonusFromConfirmedText('', 145000)).toBe(145000)
    expect(bonusFromConfirmedText('145000', 145000)).toBe(145000)
    expect(bonusFromConfirmedText('36,000', 145000)).toBe(36000)
    expect(resolveBonusEdit('escape', '1.', 145000)).toEqual({ bonus: 145000, text: '145000' })
  })

  it('调优和重置一次算出 KPI 与明细相同的人数和总额', () => {
    const roster = createRoster(SAMPLE_25).map((person) =>
      person.id === 'p05' ? { ...person, locked: true } : person,
    )
    const before = kpiFigures(roster)
    expect(before.deadCount).toBe(before.tablePitCount)
    expect(before.deadCount).toBe(5)
    const optimized = optimizeRoster(roster)
    const after = kpiFigures(optimized.people, optimized.applied)
    expect(after.deadCount).toBe(1)
    expect(after.tablePitCount).toBe(1)
    expect(after.totalBonus).toBe(2_639_000)
    const restored = kpiFigures(resetRoster(optimized.people))
    expect(restored.deadCount).toBe(5)
    expect(restored.tablePitCount).toBe(5)
    expect(restored.totalBonus).toBe(before.totalBonus)
  })

  it('导入规则时按月度税率重算盲区上界', () => {
    const changed = DEFAULT_RULES.separateBrackets.map((bracket, index) =>
      index === 1 ? { ...bracket, quickDeduction: 0 } : bracket,
    )
    const imported = importRules({
      ...DEFAULT_RULES,
      separateBrackets: changed,
      deadZones: DEFAULT_RULES.deadZones,
    })
    expect(imported.deadZones[0]?.max).toBe(38800)
    expect(imported.deadZones[0]?.max).not.toBe(DEFAULT_RULES.deadZones[0]?.max)
  })

  it('改税率后盲区上界按公式重算', () => {
    const zones = recomputeDeadZones(DEFAULT_RULES.separateBrackets)
    expect(zones.map((zone) => zone.max)).toEqual([38566.67, 160500, 318333.33, 447500, 706538.46, 1120000])
    const changed = DEFAULT_RULES.separateBrackets.map((bracket, index) =>
      index === 1 ? { ...bracket, quickDeduction: 0 } : bracket,
    )
    expect(recomputeDeadZones(changed)[0]?.max).toBe(38800)
    expect(cliffDotPosition(305000)).toEqual({ x: 305000, y: 231410 })
  })

  it('预算红线按全员拟发总额判断是否超出', () => {
    const roster = createRoster(SAMPLE_25)
    const summary = summarize(roster, {}, withRules({ budgetLimit: 1000 }))
    expect(summary.overBudget).toBeGreaterThan(0)
    expect(summarize(roster, {}, withRules({ budgetLimit: null })).overBudget).toBeNull()
  })
})
