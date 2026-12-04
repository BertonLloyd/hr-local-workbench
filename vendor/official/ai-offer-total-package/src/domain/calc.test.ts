import { describe, expect, it } from 'vitest'
import { applyCliff, buildScheme, inversionOf, penetration, signOnByYear, startupOptionNet, vestWeights } from './calc.ts'
import { CASH_WARNING, inversionBanner } from './copy.ts'
import { demoCase } from './demo.ts'
import { formatYuan } from './format.ts'
import { defaultRules } from './rules.ts'
import { buildDashboard, caseToInput } from './view.ts'

function metrics(caseId: string, schemeId: 'A' | 'B' | 'C', patch?: Partial<ReturnType<typeof caseToInput>>) {
  const demo = demoCase(caseId)
  const input = { ...caseToInput(demo, defaultRules(), schemeId), ...patch }
  return buildDashboard(input).schemes.find((item) => item.id === schemeId)!
}

describe('案例 1：2 人倒挂与方案 B 化解', () => {
  it('方案 A 按期望 45K 恰好倒挂 2 名同岗，最高倒挂 5,000 元/月', () => {
    const result = metrics('case-1', 'A')
    expect(result.monthly).toBe(45000)
    expect(result.inversionCount).toBe(2)
    expect(result.inversionMaxGap).toBe(5000)
    expect(result.aboveP75).toBe(true)
    expect(result.inHealthZone).toBe(false)
  })

  it('方案 B 改为 38K + 签约奖后不再倒挂，且首年现金总包与方案 A 相同', () => {
    const planA = metrics('case-1', 'A')
    const planB = metrics('case-1', 'B')
    expect(planB.monthly).toBe(38000)
    expect(planB.years[0].signOn).toBe(98000)
    expect(planB.inversionCount).toBe(0)
    expect(planB.inversionMaxGap).toBe(0)
    expect(planB.inHealthZone).toBe(true)
    expect(planB.year1Cash).toBe(planA.year1Cash)
    expect(planB.year1Cash).toBe(734000)
    expect(planB.year1Equity).toBe(200000)
  })

  it('其他职级的低月薪不计入同岗倒挂', () => {
    const demo = demoCase('case-1')
    expect(inversionOf(45000, demo.team, 'P8', 0).count).toBe(2)
    expect(inversionOf(45000, demo.team, 'P6', 0).count).toBe(1)
  })

  it('顶部预警句按实际人数和金额生成', () => {
    const text = inversionBanner(2, formatYuan(5000))
    expect(text).toBe('⚠️ 将导致团队 2 名同岗老员工薪资倒挂（最高倒挂 ¥5,000/月）！建议改用签约奖或股权补齐差额')
  })
})

describe('现金、用工成本与股价情景', () => {
  it('五险一金按月薪乘 12 再乘附加比例，签约奖计入当年成本', () => {
    const plan = metrics('case-1', 'A')
    expect(plan.siCost).toBe(172800)
    expect(plan.employerCost).toBe(906800)
  })

  it('签约奖分 2 年时每年一半，尾差留在第 2 年', () => {
    expect(signOnByYear(98000, 'twoYears')).toEqual([49000, 49000, 0, 0])
    expect(signOnByYear(100, 'twoYears').reduce((sum, item) => sum + item, 0)).toBe(100)
  })

  it('股价 +50% 时第 1 年归属按 1.5 倍计算，现金不变', () => {
    const base = metrics('case-1', 'B')
    const up = metrics('case-1', 'B', { priceScenario: 0.5 })
    expect(up.year1Cash).toBe(base.year1Cash)
    expect(up.year1Equity).toBe(300000)
    expect(up.years.reduce((sum, year) => sum + year.equity, 0)).toBe(1200000)
  })

  it('前低后高归属合计仍等于授予价值', () => {
    const demo = demoCase('case-1')
    const scheme = structuredClone(demo.schemes[1]!)
    scheme.vestId = 'back'
    const built = buildScheme(scheme, {
      mode: 'listed',
      grade: demo.job.grade,
      band: demo.job.band,
      team: demo.team,
      rules: defaultRules(),
      priceScenario: 0,
      dilution: 0.3,
      exitMultiple: 3,
      valuation: 0,
      fdShares: 0,
      cliffYears: 1,
    })
    expect(built.years.map((year) => year.equity)).toEqual([120000, 200000, 240000, 240000])
    expect(vestWeights(scheme)).toEqual([0.15, 0.25, 0.3, 0.3])
  })

  it('薪资渗透率用 P25 到 P90', () => {
    expect(penetration(45000, { p25: 30000, p50: 36000, p75: 44000, p90: 56000 })).toBeCloseTo(15000 / 26000, 10)
  })
})

describe('案例 2 初创期权与现金红线', () => {
  it('3 倍与 5 倍退出都先扣除行权成本', () => {
    const demo = demoCase('case-2')
    const scheme = demo.schemes[0]!
    expect(startupOptionNet(scheme, demo.job.valuation, demo.job.fdShares, 0.3, 3)).toBe(11800000)
    expect(startupOptionNet(scheme, demo.job.valuation, demo.job.fdShares, 0.3, 5)).toBe(20200000)
  })

  it('低底薪加高期权时现金占比低于 60%，并使用预警原文', () => {
    const plan = metrics('case-2', 'A')
    expect(plan.year1Cash).toBe(540000)
    expect(plan.optionNet).toBe(11800000)
    expect(plan.year1Equity).toBe(2950000)
    expect(plan.cashRatio).toBeCloseTo(540000 / 3490000, 10)
    expect(plan.cashWarning).toBe(true)
    expect(CASH_WARNING).toBe('现金偏低，谈薪易被候选人因‘画大饼’拒 Offer')
  })

  it('刚好没有股权时不预警，上市高股权方案也不用画大饼这句', () => {
    const plan = metrics('case-1', 'A')
    expect(plan.year1Equity).toBe(0)
    expect(plan.cashWarning).toBe(false)
    const leveraged = metrics('case-1', 'C')
    expect(leveraged.year1Equity).toBeGreaterThan(0)
    expect(leveraged.cashRatio).toBeLessThan(0.6)
    expect(leveraged.cashWarning).toBe(false)
  })

  it('总授予价值 800,000 元、4 年匀速，第 1 年股权为 200,000，与 20,000 股乘 40 元相同', () => {
    const demo = demoCase('case-1')
    const rules = defaultRules()
    const context = {
      mode: 'listed' as const,
      grade: demo.job.grade,
      band: demo.job.band,
      team: demo.team,
      rules,
      priceScenario: 0,
      dilution: 0.3,
      exitMultiple: 3 as const,
      valuation: 0,
      fdShares: 0,
      cliffYears: 1,
    }
    const byValue = structuredClone(demo.schemes[1]!)
    byValue.equityMode = 'value'
    byValue.grantValue = 800000
    byValue.grantShares = 0
    byValue.vestId = 'even'
    const byShares = demo.schemes[1]!
    expect(buildScheme(byValue, context).year1Equity).toBe(200000)
    expect(buildScheme(byShares, context).year1Equity).toBe(200000)
  })

  it('Cliff 为 1 时案例 2 第 1 年不变，Cliff 为 2 时第 1 年股权为 0', () => {
    expect(applyCliff([0.25, 0.25, 0.25, 0.25], 1)).toEqual([0.25, 0.25, 0.25, 0.25])
    expect(applyCliff([0.25, 0.25, 0.25, 0.25], 2)).toEqual([0, 0.5, 0.25, 0.25])
    const base = metrics('case-2', 'A')
    expect(base.year1Equity).toBe(2950000)
    expect(base.optionNet).toBe(11800000)
    const demo = demoCase('case-2')
    demo.job.cliffYears = 2
    const shifted = buildDashboard(caseToInput(demo, defaultRules(), 'A')).active
    expect(shifted.optionNet).toBe(11800000)
    expect(shifted.year1Equity).toBe(0)
    expect(shifted.years[1]?.equity).toBe(5900000)
  })
})

describe('案例 3 传统企业全口径', () => {
  it('13 薪加绩效包后没有同岗倒挂，用工成本含五险一金', () => {
    const plan = metrics('case-3', 'A')
    expect(plan.year1Cash).toBe(318000)
    expect(plan.siCost).toBe(76800)
    expect(plan.employerCost).toBe(394800)
    expect(plan.inversionCount).toBe(0)
    expect(plan.inHealthZone).toBe(true)
    expect(plan.year1Equity).toBe(0)
  })
})

describe('图和指标同一套数', () => {
  it('第 1 年堆叠合计等于年化全口径总包', () => {
    const view = buildDashboard(caseToInput(demoCase('case-1'), defaultRules(), 'B'))
    const year = view.active.years[0]
    expect(year.fixed + year.bonus + year.signOn + year.equity).toBe(view.active.year1Total)
    expect(view.banner).toBeNull()
    expect(view.lightText).toContain('P50–P75')
  })
})
