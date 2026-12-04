import type { DemoCase, SchemeId, SchemeInput } from './types.ts'

function scheme(id: SchemeId, input: Partial<SchemeInput> & Pick<SchemeInput, 'monthly' | 'payMonths'>): SchemeInput {
  return {
    id,
    monthly: input.monthly,
    payMonths: input.payMonths,
    bonus: input.bonus ?? 0,
    allowanceMonthly: input.allowanceMonthly ?? 0,
    signOn: input.signOn ?? 0,
    signOnMode: input.signOnMode ?? 'once',
    equityMode: input.equityMode ?? 'shares',
    grantValue: input.grantValue ?? 0,
    grantShares: input.grantShares ?? 0,
    sharePrice: input.sharePrice ?? 0,
    quoteCurrency: input.quoteCurrency ?? 'CNY',
    vestId: input.vestId ?? 'even',
    customVest: input.customVest ?? [0.25, 0.25, 0.25, 0.25],
    optionShares: input.optionShares ?? 0,
    ownershipPct: input.ownershipPct ?? 0,
    strike: input.strike ?? 0,
  }
}

const CASES: DemoCase[] = [
  {
    id: 'case-1',
    title: '上市公司挖高级研发专家（期望月薪 45K，触发 2 人倒挂，改用 38K + 签约奖 + RSU 完美化解）',
    mode: 'listed',
    job: {
      title: '高级研发专家',
      candidate: '候选人甲',
      city: '上海',
      grade: 'P8',
      band: { p25: 30000, p50: 36000, p75: 44000, p90: 56000 },
      valuation: 0,
      fdShares: 0,
      cliffYears: 1,
    },
    team: [
      { id: 'c1-a', name: '同岗甲', grade: 'P8', monthly: 40000 },
      { id: 'c1-b', name: '同岗乙', grade: 'P8', monthly: 42000 },
      { id: 'c1-c', name: '同岗丙', grade: 'P8', monthly: 48000 },
      { id: 'c1-d', name: '同岗丁', grade: 'P8', monthly: 52000 },
      { id: 'c1-e', name: '其他岗', grade: 'P6', monthly: 30000 },
    ],
    schemes: [
      scheme('A', {
        monthly: 45000,
        payMonths: 14,
        bonus: 80000,
        allowanceMonthly: 2000,
      }),
      scheme('B', {
        monthly: 38000,
        payMonths: 14,
        bonus: 80000,
        allowanceMonthly: 2000,
        signOn: 98000,
        signOnMode: 'once',
        grantShares: 20000,
        sharePrice: 40,
      }),
      scheme('C', {
        monthly: 32000,
        payMonths: 14,
        bonus: 80000,
        allowanceMonthly: 2000,
        grantShares: 50000,
        sharePrice: 40,
      }),
    ],
    activeId: 'A',
    dilution: 0.3,
    exitMultiple: 3,
    priceScenario: 0,
  },
  {
    id: 'case-2',
    title: '初创 B 轮公司招销售总监（低底薪 + 高期权 3x/5x 退出测算）',
    mode: 'startup',
    job: {
      title: '销售总监',
      candidate: '候选人乙',
      city: '深圳',
      grade: 'M3',
      band: { p25: 25000, p50: 35000, p75: 50000, p90: 70000 },
      valuation: 600000000,
      fdShares: 10000000,
      cliffYears: 1,
    },
    team: [
      { id: 'c2-a', name: '同岗甲', grade: 'M3', monthly: 36000 },
      { id: 'c2-b', name: '同岗乙', grade: 'M3', monthly: 42000 },
      { id: 'c2-c', name: '同岗丙', grade: 'M3', monthly: 48000 },
    ],
    schemes: [
      scheme('A', {
        monthly: 30000,
        payMonths: 12,
        bonus: 180000,
        optionShares: 100000,
        ownershipPct: 0.01,
        strike: 8,
      }),
      scheme('B', {
        monthly: 42000,
        payMonths: 12,
        bonus: 120000,
        signOn: 60000,
        optionShares: 60000,
        ownershipPct: 0.006,
        strike: 8,
      }),
      scheme('C', {
        monthly: 22000,
        payMonths: 12,
        bonus: 200000,
        optionShares: 150000,
        ownershipPct: 0.015,
        strike: 8,
      }),
    ],
    activeId: 'A',
    dilution: 0.3,
    exitMultiple: 3,
    priceScenario: 0,
  },
  {
    id: 'case-3',
    title: '传统制造/服务业招核心主管（13 薪 + 绩效包 + 五险一金全口径成本核算）',
    mode: 'traditional',
    job: {
      title: '核心主管',
      candidate: '候选人丙',
      city: '成都',
      grade: 'S4',
      band: { p25: 15000, p50: 18000, p75: 24000, p90: 30000 },
      valuation: 0,
      fdShares: 0,
      cliffYears: 1,
    },
    team: [
      { id: 'c3-a', name: '同岗甲', grade: 'S4', monthly: 21000 },
      { id: 'c3-b', name: '同岗乙', grade: 'S4', monthly: 23000 },
      { id: 'c3-c', name: '同岗丙', grade: 'S4', monthly: 26000 },
    ],
    schemes: [
      scheme('A', { monthly: 20000, payMonths: 13, bonus: 40000, allowanceMonthly: 1500 }),
      scheme('B', {
        monthly: 18000,
        payMonths: 13,
        bonus: 40000,
        allowanceMonthly: 1500,
        signOn: 26000,
        signOnMode: 'once',
      }),
      scheme('C', { monthly: 22000, payMonths: 13, bonus: 40000, allowanceMonthly: 1500 }),
    ],
    activeId: 'A',
    dilution: 0.3,
    exitMultiple: 1,
    priceScenario: 0,
  },
]

export const DEFAULT_CASE_ID = 'case-1'

export function caseList(): { id: string; title: string }[] {
  return CASES.map((item) => ({ id: item.id, title: item.title }))
}

export function demoCase(id: string): DemoCase {
  const found = CASES.find((item) => item.id === id) ?? CASES[0]
  if (!found) throw new Error('缺少演示案例')
  return structuredClone(found)
}
