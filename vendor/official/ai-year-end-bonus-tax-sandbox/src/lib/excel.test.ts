import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { SAMPLE_25 } from '../data/sample25.ts'
import { parseMoney } from './money.ts'
import { rowPlan, createRoster } from './payroll.ts'
import {
  applyColumnMap,
  buildInputWorkbook,
  buildOptimizedWorkbook,
  buildTemplateWorkbook,
  describeImport,
  parsePayrollSheet,
  previewPayrollSheet,
  workbookBytes,
  type ExportSource,
} from './excel.ts'

describe('金额解析', () => {
  it('识别货币符号、千分位、全角数字和负数', () => {
    expect(parseMoney('¥12,500')).toBe(12500)
    expect(parseMoney(' ３６,０００.５０元 ')).toBe(36000.5)
    expect(parseMoney('(1,600)')).toBe(-1600)
    expect(parseMoney('－8000')).toBe(-8000)
    expect(parseMoney('')).toBeNull()
    expect(parseMoney('待定')).toBeNull()
  })
})

describe('工资表导入导出', () => {
  it('把「综合所得预估」对上，也允许手选后再测算', () => {
    const csv = '员工姓名,年终奖,综合所得预估\n甲*,36500,180000\n乙*,8000,-16000\n'
    const preview = previewPayrollSheet(csv)
    expect(preview).toBeTruthy()
    expect(preview?.suggested.name).toBe(0)
    expect(preview?.suggested.bonus).toBe(1)
    expect(preview?.suggested.annualTaxableIncome).toBe(2)
    const parsed = applyColumnMap(preview!, preview!.suggested)
    expect(parsed.people.map((person) => person.annualTaxableIncome)).toEqual([180000, -16000])
    const manual = applyColumnMap(preview!, { name: 0, bonus: 1 })
    expect(manual.missingTaxable).toBe(2)
    expect(manual.people[0]?.annualTaxableIncome).toBe(0)
    const fixed = applyColumnMap(preview!, { name: 0, bonus: 1, annualTaxableIncome: 2 })
    expect(fixed.people[0]?.annualTaxableIncome).toBe(180000)
  })

  it('标准模板能读入示例行，并识别负数所得', () => {
    const parsed = parsePayrollSheet(workbookBytes(buildTemplateWorkbook()))
    expect(parsed.people).toHaveLength(2)
    expect(parsed.people[0].bonus).toBe(36500)
    expect(parsed.people[1].annualTaxableIncome).toBe(-4000)
    expect(parsed.people[1].annualGross).toBe(78000)
    expect(parsed.people[1].specialBreakdown?.elder).toBe(12000)
  })

  it('识别标题行和常见中文表头别名', () => {
    const csv = [
      '某某公司年终奖测算',
      '员工姓名,所属部门,职位,月工资,应纳税所得额,全年一次性奖金',
      '张三,销售部,经理,25000,180000,36500',
      '李四,财务部,出纳,6500,-4000,22000',
      ', , , , ,',
    ].join('\n')
    const parsed = parsePayrollSheet(csv)
    expect(parsed.people).toHaveLength(2)
    expect(parsed.skipped).toBe(0)
    expect(parsed.people[0]).toMatchObject({ name: '张三', department: '销售部', role: '经理', bonus: 36500 })
    expect(parsed.people[1].annualTaxableIncome).toBe(-4000)
  })

  it('跳过无法识别的行，空的综合所得按 0 并提示', () => {
    const csv = '姓名,拟发年终奖,年度综合应纳税所得额预估\n王五,8000,\n,1000,0\n赵六,不是数字,0\n'
    const parsed = parsePayrollSheet(csv)
    expect(parsed.people).toHaveLength(1)
    expect(parsed.people[0].annualTaxableIncome).toBe(0)
    expect(parsed.missingTaxable).toBe(1)
    expect(parsed.skipped).toBe(2)
    expect(describeImport(parsed).tone).toBe('warn')
    expect(describeImport({ people: [], skipped: 1, missingTaxable: 0 }).tone).toBe('err')
  })

  it('导出的优化方案可以再读回原拟发奖金', () => {
    const roster = createRoster(SAMPLE_25)
    const rows: ExportSource[] = roster.map((person) => ({
      person,
      plan: rowPlan(person, undefined),
    }))
    const parsed = parsePayrollSheet(workbookBytes(buildOptimizedWorkbook(rows)))
    expect(parsed.people).toHaveLength(25)
    expect(parsed.people[0].bonus).toBe(36500)
    expect(parsed.people[0].name).toBe('张*')
    const pit = rows.find((row) => row.plan.beforeBonus === 37500)
    expect(pit?.plan.afterBonus).toBe(36000)
    expect(pit?.plan.excess).toBe(1500)
  })

  it('仓库里的示例工资表就是 25 人样本', () => {
    const bytes = readFileSync(new URL('../../samples/示例工资表.xlsx', import.meta.url))
    const parsed = parsePayrollSheet(bytes)
    expect(parsed.people.map((person) => person.bonus)).toEqual(SAMPLE_25.map((person) => person.bonus))
    expect(parsed.people.map((person) => person.name)).toEqual(SAMPLE_25.map((person) => person.name))
    const again = parsePayrollSheet(workbookBytes(buildInputWorkbook(SAMPLE_25)))
    expect(again.people.map((person) => [person.name, person.bonus, person.annualTaxableIncome])).toEqual(
      SAMPLE_25.map((person) => [person.name, person.bonus, person.annualTaxableIncome]),
    )
  })
})
