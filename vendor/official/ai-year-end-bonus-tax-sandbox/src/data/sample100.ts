import type { EmployeeInput } from '../lib/payroll.ts'
import { statusOf, toPlan } from '../lib/tax.ts'

const SURNAMES = Array.from(
  '赵钱孙李周吴郑王冯陈褚卫蒋沈韩杨朱秦尤许何吕施张孔曹严华金魏陶姜戚谢邹喻柏水窦章云苏潘葛奚范彭郎鲁韦昌马苗凤花方俞任袁柳酆鲍史唐费廉岑薛雷贺倪汤滕殷罗毕郝邬安常乐于时傅皮卞齐康伍余元卜顾孟平黄和穆萧尹',
)

const DEPARTMENTS = ['研发中心', '产品部', '销售部', '市场部', '人力资源部', '财务部', '客户成功部'] as const

const ROLES: Record<(typeof DEPARTMENTS)[number], readonly string[]> = {
  研发中心: ['后端工程师', '前端工程师', '测试工程师', '算法工程师', '研发经理'],
  产品部: ['产品经理', '产品专员', '产品总监'],
  销售部: ['销售代表', '大客户经理', '销售经理', '销售总监'],
  市场部: ['市场专员', '品牌经理', '市场经理'],
  人力资源部: ['人事专员', '薪酬专员', '人力资源经理'],
  财务部: ['会计', '出纳', '财务主管', '财务经理'],
  客户成功部: ['客户专员', '客户经理', '实施顾问'],
}

interface SpecialCase {
  bonus: number
  annualTaxableIncome: number
  monthlySalary: number
  role: string
}

const DEAD_CASES: readonly SpecialCase[] = [
  { bonus: 37000, annualTaxableIncome: 220000, monthlySalary: 28000, role: '销售经理' },
  { bonus: 36800, annualTaxableIncome: 260000, monthlySalary: 32000, role: '大客户经理' },
  { bonus: 145000, annualTaxableIncome: 300000, monthlySalary: 40000, role: '技术专家' },
  { bonus: 148000, annualTaxableIncome: 360000, monthlySalary: 45000, role: '架构师' },
  { bonus: 305000, annualTaxableIncome: 520000, monthlySalary: 60000, role: '产品总监' },
  { bonus: 308000, annualTaxableIncome: 600000, monthlySalary: 70000, role: '研发总监' },
  { bonus: 425000, annualTaxableIncome: 800000, monthlySalary: 90000, role: '销售总监' },
  { bonus: 430000, annualTaxableIncome: 900000, monthlySalary: 100000, role: '财务总监' },
  { bonus: 665000, annualTaxableIncome: 1500000, monthlySalary: 160000, role: '副总经理' },
  { bonus: 680000, annualTaxableIncome: 1600000, monthlySalary: 170000, role: '技术副总裁' },
  { bonus: 961000, annualTaxableIncome: 1800000, monthlySalary: 200000, role: '总经理' },
  { bonus: 1000000, annualTaxableIncome: 2000000, monthlySalary: 220000, role: '业务负责人' },
]

const MERGE_CASES: readonly SpecialCase[] = [
  { bonus: 6000, annualTaxableIncome: -24000, monthlySalary: 4000, role: '客户专员' },
  { bonus: 8000, annualTaxableIncome: -18000, monthlySalary: 4500, role: '市场助理' },
  { bonus: 10000, annualTaxableIncome: -12000, monthlySalary: 5000, role: '人事助理' },
  { bonus: 15000, annualTaxableIncome: -20000, monthlySalary: 4800, role: '出纳' },
  { bonus: 18000, annualTaxableIncome: -8000, monthlySalary: 6000, role: '实施助理' },
  { bonus: 22000, annualTaxableIncome: -5000, monthlySalary: 6500, role: '销售助理' },
  { bonus: 25000, annualTaxableIncome: -30000, monthlySalary: 4200, role: '产品助理' },
  { bonus: 30000, annualTaxableIncome: -6000, monthlySalary: 7000, role: '测试助理' },
]

const SAFE_BANDS: ReadonlyArray<readonly [number, number, number]> = [
  [8000, 32000, 20000],
  [42000, 138000, 120000],
  [168000, 290000, 220000],
  [325000, 415000, 520000],
  [455000, 650000, 900000],
  [720000, 950000, 1400000],
  [1140000, 1500000, 1800000],
]

function makeRng(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
}

function intBetween(rng: () => number, min: number, max: number): number {
  const value = Math.round(min + rng() * (max - min))
  const rounded = Math.round(value / 100) * 100
  return Math.min(max, Math.max(min, rounded))
}

function personFrom(
  index: number,
  item: SpecialCase,
  department: (typeof DEPARTMENTS)[number],
): EmployeeInput {
  return {
    id: `n${String(index + 1).padStart(3, '0')}`,
    name: `${SURNAMES[index]}*`,
    department,
    role: item.role,
    monthlySalary: item.monthlySalary,
    annualTaxableIncome: item.annualTaxableIncome,
    bonus: item.bonus,
  }
}

function buildSafe(index: number, rng: () => number): EmployeeInput {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const [minBonus, maxBonus, minTaxable] = SAFE_BANDS[Math.floor(rng() * SAFE_BANDS.length)]
    const bonus = intBetween(rng, minBonus, maxBonus)
    const annualTaxableIncome = intBetween(rng, minTaxable, minTaxable + 180000)
    const department = DEPARTMENTS[index % DEPARTMENTS.length]
    const roles = ROLES[department]
    const role = roles[Math.floor(rng() * roles.length)]
    const monthlySalary = Math.max(4500, Math.round(((annualTaxableIncome + 90000) / 12) / 100) * 100)
    const candidate: EmployeeInput = {
      id: `n${String(index + 1).padStart(3, '0')}`,
      name: `${SURNAMES[index]}*`,
      department,
      role,
      monthlySalary,
      annualTaxableIncome,
      bonus,
    }
    const plan = toPlan(candidate.bonus, candidate.annualTaxableIncome, 'suggest')
    if (statusOf(candidate.bonus, candidate.annualTaxableIncome) === 'safe' && plan.method === 'separate' && plan.excess === 0) {
      return candidate
    }
  }
  throw new Error(`无法生成第 ${index + 1} 位安全员工`)
}

/** 虚构的 100 人演示名单：12 人踩盲区，8 人建议并入综合所得，其余单独计税更合适。 */
export function buildSample100(): EmployeeInput[] {
  if (SURNAMES.length < 100) throw new Error(`姓氏不足 100 个，当前 ${SURNAMES.length}`)
  const rng = makeRng(20261202)
  const people: EmployeeInput[] = []
  DEAD_CASES.forEach((item, index) => {
    people.push(personFrom(index, item, DEPARTMENTS[index % DEPARTMENTS.length]))
  })
  MERGE_CASES.forEach((item, index) => {
    const at = DEAD_CASES.length + index
    people.push(personFrom(at, item, DEPARTMENTS[at % DEPARTMENTS.length]))
  })
  for (let index = DEAD_CASES.length + MERGE_CASES.length; index < 100; index += 1) {
    people.push(buildSafe(index, rng))
  }

  const dead = people.filter((person) => statusOf(person.bonus, person.annualTaxableIncome) === 'dead')
  const merge = people.filter((person) => statusOf(person.bonus, person.annualTaxableIncome) === 'merge')
  if (dead.length !== DEAD_CASES.length || merge.length !== MERGE_CASES.length) {
    throw new Error(`100 人名单状态不符：盲区 ${dead.length}，合并 ${merge.length}`)
  }
  for (const person of dead) {
    if (toPlan(person.bonus, person.annualTaxableIncome, 'suggest').method !== 'separate') {
      throw new Error(`${person.id} 虽在盲区，但并入综合所得更低，演示口径被打乱`)
    }
  }
  return people
}

export const SAMPLE_100: EmployeeInput[] = buildSample100()
