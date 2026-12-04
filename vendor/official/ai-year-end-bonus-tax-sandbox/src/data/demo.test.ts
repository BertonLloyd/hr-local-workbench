import { describe, expect, it } from 'vitest'
import { SAMPLE_25 } from './sample25.ts'
import { SAMPLE_100, buildSample100 } from './sample100.ts'
import { disambiguateMasked, maskName } from '../lib/name.ts'
import { canOptimize, createRoster, optimizeRoster, resetRoster, updateBonus } from '../lib/payroll.ts'
import { toCents } from '../lib/money.ts'
import { statusOf, toPlan, type PitStatus } from '../lib/tax.ts'

const EXPECTED_25: Record<string, PitStatus> = {
  p01: 'dead',
  p02: 'dead',
  p03: 'dead',
  p04: 'dead',
  p05: 'dead',
  p06: 'merge',
  p07: 'merge',
  p08: 'merge',
  p09: 'safe',
  p10: 'safe',
  p11: 'safe',
  p12: 'safe',
  p13: 'safe',
  p14: 'safe',
  p15: 'safe',
  p16: 'safe',
  p17: 'safe',
  p18: 'safe',
  p19: 'safe',
  p20: 'safe',
  p21: 'safe',
  p22: 'safe',
  p23: 'safe',
  p24: 'safe',
  p25: 'safe',
}

describe('25 人样本', () => {
  it('恰好 5 人踩盲区、3 人建议合并、17 人安全', () => {
    expect(SAMPLE_25).toHaveLength(25)
    for (const person of SAMPLE_25) {
      const status = statusOf(person.bonus, person.annualTaxableIncome)
      expect(`${person.id}:${status}`).toBe(`${person.id}:${EXPECTED_25[person.id]}`)
      expect(person.name.endsWith('*')).toBe(true)
    }
    const plans = SAMPLE_25.map((person) => toPlan(person.bonus, person.annualTaxableIncome, 'suggest'))
    expect(plans.filter((plan) => plan.status === 'dead')).toHaveLength(5)
    expect(plans.filter((plan) => plan.status === 'merge')).toHaveLength(3)
    expect(plans.filter((plan) => plan.status === 'safe')).toHaveLength(17)
    for (const plan of plans) {
      if (plan.status === 'safe') {
        expect(plan.extraTakeHome).toBe(0)
        expect(plan.taxSaved).toBe(0)
        expect(plan.method).toBe('separate')
      }
      if (plan.status === 'dead') expect(plan.method).toBe('separate')
      if (plan.status === 'merge') expect(plan.method).toBe('merged')
    }
  })

  it('五名盲区员工的奖金与调优结果符合样例', () => {
    const byId = Object.fromEntries(SAMPLE_25.map((person) => [person.id, person]))
    expect(byId.p01.bonus).toBe(36500)
    expect(byId.p02.bonus).toBe(37500)
    expect(byId.p03.bonus).toBe(145000)
    expect(byId.p04.bonus).toBe(150000)
    expect(byId.p05.bonus).toBe(305000)
    const plans = ['p01', 'p02', 'p03', 'p04', 'p05', 'p06', 'p07', 'p08'].map((id) =>
      toPlan(byId[id].bonus, byId[id].annualTaxableIncome, 'suggest'),
    )
    expect(toCents(plans.reduce((sum, plan) => sum + plan.taxSaved, 0))).toBe(4_828_000)
    expect(toCents(plans.reduce((sum, plan) => sum + plan.extraTakeHome, 0))).toBe(3_428_000)
    expect(plans.reduce((sum, plan) => sum + plan.excess, 0)).toBe(14000)
    expect(plans[0]?.advice).toBe('调至 36,000，超出 500 元，建议转入次月薪资')
  })

  it('一键调优后盲区清空，重置后回到原奖金', () => {
    const roster = createRoster(SAMPLE_25)
    expect(canOptimize(roster)).toBe(true)
    const optimized = optimizeRoster(roster)
    expect(optimized.people.some((person) => statusOf(person.bonus, person.annualTaxableIncome) === 'dead')).toBe(false)
    expect(optimized.people.find((person) => person.id === 'p02')?.bonus).toBe(36000)
    expect(optimized.people.find((person) => person.id === 'p06')?.method).toBe('merged')
    expect(optimized.people.find((person) => person.id === 'p06')?.bonus).toBe(8000)
    const edited = updateBonus(optimized.people, 'p16', 37000)
    expect(statusOf(edited.find((person) => person.id === 'p16')!.bonus, edited.find((person) => person.id === 'p16')!.annualTaxableIncome)).toBe('dead')
    const restored = resetRoster(edited)
    expect(restored.find((person) => person.id === 'p16')?.bonus).toBe(30000)
    expect(restored.every((person) => person.method === 'separate')).toBe(true)
  })
})

describe('100 人演示名单', () => {
  it('稳定包含 12 名盲区员工和 8 名合并计税员工', () => {
    expect(SAMPLE_100).toHaveLength(100)
    expect(buildSample100().map((person) => person.bonus)).toEqual(SAMPLE_100.map((person) => person.bonus))
    const statuses = SAMPLE_100.map((person) => statusOf(person.bonus, person.annualTaxableIncome))
    expect(statuses.filter((status) => status === 'dead')).toHaveLength(12)
    expect(statuses.filter((status) => status === 'merge')).toHaveLength(8)
    expect(statuses.filter((status) => status === 'safe')).toHaveLength(80)
    const names = new Set(SAMPLE_100.map((person) => person.name))
    expect(names.size).toBe(100)
    for (const person of SAMPLE_100) expect(person.name.endsWith('*')).toBe(true)
    const cliff = SAMPLE_100.find((person) => person.bonus === 961000)
    expect(cliff).toBeTruthy()
    const cliffPlan = toPlan(cliff!.bonus, cliff!.annualTaxableIncome, 'suggest')
    expect(cliffPlan.advice).toBe('调至 960,000，超出 1,000 元，建议转入次月薪资')
    expect(cliffPlan.excess).toBe(1000)
    for (const person of [...SAMPLE_25, ...SAMPLE_100]) {
      expect(person.bonus % 100).toBe(0)
      expect(person.monthlySalary % 100).toBe(0)
      expect(Math.abs(person.annualTaxableIncome % 100)).toBe(0)
    }
  })
})

describe('姓名脱敏', () => {
  it('保留姓、隐去名，已脱敏的不再改写', () => {
    expect(maskName('张三')).toBe('张*三')
    expect(maskName('张*')).toBe('张*')
    expect(maskName('欧阳娜娜')).toBe('欧阳*娜')
    expect(maskName(' 李四 ')).toBe('李*四')
    expect(maskName('')).toBe('未命名')
    expect(maskName('测试甲')).toBe('测*甲')
    expect(maskName('测试乙')).toBe('测*乙')
    expect(disambiguateMasked(['测试甲', '测试乙', '测试丙', '测试丁'])).toEqual(['测*甲', '测*乙', '测*丙', '测*丁'])
    expect(disambiguateMasked(['张三丰', '张伟丰'])).toEqual(['张*丰', '张*丰2'])
  })
})
