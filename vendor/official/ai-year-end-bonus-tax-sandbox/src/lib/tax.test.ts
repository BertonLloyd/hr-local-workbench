import { describe, expect, it } from 'vitest'
import { toCents } from './money.ts'
import {
  annualBracket,
  annualTax,
  DEAD_ZONES,
  findDeadZone,
  mergedBonusTax,
  separateBracket,
  separateCurve,
  separateDetail,
  separateTakeHome,
  separateTax,
  shortfallVersusThreshold,
  statusOf,
  toPlan,
} from './tax.ts'

function cents(yuan: number): number {
  return toCents(yuan)
}

describe('单独计税税率表', () => {
  it('恰好落在临界点用低档，超过 0.01 元进入下一档', () => {
    const edges: Array<[number, number, number]> = [
      [36000, 0.03, 0],
      [36000.01, 0.1, 210],
      [144000, 0.1, 210],
      [144000.01, 0.2, 1410],
      [300000, 0.2, 1410],
      [300000.01, 0.25, 2660],
      [420000, 0.25, 2660],
      [420000.01, 0.3, 4410],
      [660000, 0.3, 4410],
      [660000.01, 0.35, 7160],
      [960000, 0.35, 7160],
      [960000.01, 0.45, 15160],
    ]
    for (const [bonus, rate, quickDeduction] of edges) {
      expect(separateBracket(bonus)).toEqual({ rate, quickDeduction })
    }
  })

  it('月度 3000 元用 3%，3000.01 元用 10%', () => {
    expect(separateBracket(3000 * 12).rate).toBe(0.03)
    expect(separateBracket(36000.12).rate).toBe(0.1)
    expect(cents(separateTax(36000.12))).toBe(cents(36000.12 * 0.1 - 210))
  })

  it('税额等于奖金乘税率再减速算扣除数', () => {
    expect(separateTax(36000)).toBe(1080)
    expect(separateTakeHome(36000)).toBe(34920)
    expect(separateTax(37500)).toBe(3540)
    expect(separateTakeHome(37500)).toBe(33960)
    expect(separateTax(144000)).toBe(14190)
    expect(separateTakeHome(144000)).toBe(129810)
    expect(separateTax(300000)).toBe(58590)
    expect(separateTakeHome(300000)).toBe(241410)
    expect(separateTax(420000)).toBe(102340)
    expect(separateTakeHome(420000)).toBe(317660)
    expect(separateTax(660000)).toBe(193590)
    expect(separateTakeHome(660000)).toBe(466410)
    expect(separateTax(960000)).toBe(328840)
    expect(separateTakeHome(960000)).toBe(631160)
    expect(cents(separateTax(36001))).toBe(339010)
    expect(cents(separateTakeHome(36001))).toBe(3261090)
    const big = separateDetail(2_000_000)
    expect(big.rate).toBe(0.45)
    expect(big.tax).toBe(884840)
    expect(findDeadZone(2_000_000)).toBeNull()
  })

  it('奖金为 0 或负数时不产生税额', () => {
    expect(separateTax(0)).toBe(0)
    expect(separateTax(-100)).toBe(0)
    expect(findDeadZone(0)).toBeNull()
    expect(findDeadZone(-1)).toBeNull()
  })
})

describe('综合所得年度税率表', () => {
  it('临界点含本数，超过后进入下一档', () => {
    expect(annualBracket(36000).rate).toBe(0.03)
    expect(annualBracket(36000.01).rate).toBe(0.1)
    expect(annualBracket(144000).rate).toBe(0.1)
    expect(annualBracket(144000.01).rate).toBe(0.2)
    expect(annualBracket(960000).rate).toBe(0.35)
    expect(annualBracket(960000.01).rate).toBe(0.45)
  })

  it('按年度速算扣除数计税，所得为负或零时税额为 0', () => {
    expect(annualTax(0)).toBe(0)
    expect(annualTax(-20000)).toBe(0)
    expect(annualTax(36000)).toBe(1080)
    expect(annualTax(100000)).toBe(7480)
    expect(annualTax(144000)).toBe(11880)
    expect(annualTax(150000)).toBe(13080)
    expect(annualTax(200000)).toBe(23080)
    expect(annualTax(300000)).toBe(43080)
    expect(annualTax(360000)).toBe(58080)
    expect(annualTax(500000)).toBe(97080)
    expect(annualTax(800000)).toBe(194080)
    expect(annualTax(1_200_000)).toBe(358080)
  })
})

describe('六档盲区', () => {
  it('使用给定闭区间，临界点本身不在盲区内', () => {
    for (const zone of DEAD_ZONES) {
      expect(findDeadZone(zone.threshold)).toBeNull()
      expect(findDeadZone(zone.min)?.index).toBe(zone.index)
      expect(findDeadZone(zone.max)?.index).toBe(zone.index)
      expect(findDeadZone(roundUpCent(zone.max))).toBeNull()
      expect(shortfallVersusThreshold(zone.max)).toBe(0)
    }
  })

  it('区间内的已知点少到手金额正确', () => {
    expect(findDeadZone(36000.01)?.threshold).toBe(36000)
    expect(findDeadZone(38566.67)?.index).toBe(1)
    expect(findDeadZone(38566.68)).toBeNull()
    expect(cents(shortfallVersusThreshold(36001))).toBe(230910)
    expect(shortfallVersusThreshold(37500)).toBe(960)
    expect(shortfallVersusThreshold(145000)).toBe(12400)
    expect(shortfallVersusThreshold(150000)).toBe(8400)
    expect(shortfallVersusThreshold(305000)).toBe(10000)
    expect(cents(shortfallVersusThreshold(144001))).toBe(1_319_920)
    expect(cents(shortfallVersusThreshold(300001))).toBe(1_374_925)
    expect(cents(shortfallVersusThreshold(420001))).toBe(1_924_930)
    expect(cents(shortfallVersusThreshold(660001))).toBe(3_024_935)
    expect(cents(shortfallVersusThreshold(960001))).toBe(8_799_945)
    expect(shortfallVersusThreshold(50000)).toBe(0)
    expect(shortfallVersusThreshold(144000)).toBe(0)
  })

  it('盲区上沿多发的部分几乎全部变成税额，员工到手不再增加', () => {
    const plan = toPlan(160500, 400000, 'suggest')
    expect(plan.status).toBe('dead')
    expect(plan.afterBonus).toBe(144000)
    expect(plan.excess).toBe(16500)
    expect(plan.extraTakeHome).toBe(0)
    expect(plan.taxSaved).toBe(16500)
  })
})

describe('并入综合所得', () => {
  it('应纳税所得额为负时，并入更便宜', () => {
    const taxable = -15000
    const bonus = 20000
    expect(separateTax(bonus)).toBe(600)
    expect(mergedBonusTax(taxable, bonus)).toBe(150)
    expect(mergedBonusTax(taxable, bonus)).toBe(annualTax(5000) - annualTax(0))
    const plan = toPlan(bonus, taxable, 'suggest')
    expect(plan.method).toBe('merged')
    expect(plan.status).toBe('merge')
    expect(plan.afterBonus).toBe(20000)
    expect(plan.extraTakeHome).toBe(450)
    expect(plan.taxSaved).toBe(450)
    expect(plan.advice).toBe('建议改为并入综合所得计税，少缴个税 450 元')
  })

  it('扣除把奖金完全吸收时，并入税额为 0', () => {
    expect(mergedBonusTax(-20000, 12000)).toBe(0)
    expect(separateTax(12000)).toBe(360)
    expect(statusOf(12000, -20000)).toBe('merge')
  })

  it('应纳税所得额已经较高时，单独计税更便宜', () => {
    const bonus = 145000
    const taxable = 350000
    expect(separateTax(bonus)).toBeLessThan(mergedBonusTax(taxable, bonus))
    const plan = toPlan(bonus, taxable, 'suggest')
    expect(plan.status).toBe('dead')
    expect(plan.method).toBe('separate')
    expect(plan.afterBonus).toBe(144000)
    expect(plan.excess).toBe(1000)
    expect(plan.extraTakeHome).toBe(12400)
    expect(plan.advice).toBe('调至 144,000，超出 1,000 元，建议转入次月薪资')
  })

  it('37500 元调回 36000 元的建议与少到手金额', () => {
    const plan = toPlan(37500, 220000, 'suggest')
    expect(plan.advice).toBe('调至 36,000，超出 1,500 元，建议转入次月薪资')
    expect(plan.shortfall).toBe(960)
    expect(plan.taxSaved).toBe(2460)
    expect(plan.extraTakeHome).toBe(960)
    const done = toPlan(37500, 220000, 'done')
    expect(done.advice).toBe('已调至 36,000，超出 1,500 元，建议转入次月薪资')
  })
})

describe('税负断崖曲线', () => {
  it('临界点后立刻少到手', () => {
    const curve = separateCurve(200000)
    const at = curve.find(([bonus]) => bonus === 36000)
    const after = curve.find(([bonus]) => bonus === 36000.01)
    expect(at).toBeTruthy()
    expect(after).toBeTruthy()
    expect(after![1]).toBeLessThan(at![1])
  })
})

function roundUpCent(yuan: number): number {
  return (toCents(yuan) + 1) / 100
}
