import { read, utils, write, type WorkBook, type WorkSheet } from 'xlsx'
import { normalizeBonus, normalizeMoney, parseMoney } from './money.ts'
import type { EmployeeInput, PersonRecord, SpecialBreakdown } from './payroll.ts'
import { effectiveTaxable } from './payroll.ts'
import { excessLabel, type TaxRules } from './rules.ts'
import { METHOD_LABEL, STATUS_LABEL, settlementAmount, type PlanView } from './tax.ts'

const FIELD_ALIASES = {
  name: ['姓名', '员工姓名', '名字', '人员姓名'],
  department: ['部门', '所属部门', '部门名称'],
  role: ['岗位', '职位', '职务', '岗位名称', '职位名称'],
  monthlySalary: ['月薪', '月工资', '月基本工资', '基本工资', '月度工资'],
  annualTaxableIncome: [
    '年度剩余应纳税所得额预估',
    '年度剩余应纳税所得额',
    '剩余应纳税所得额',
    '年度综合应纳税所得额预估',
    '年度综合应纳税所得额',
    '综合所得应纳税所得额预估',
    '应纳税所得额预估',
    '年度应纳税所得额',
    '应纳税所得额',
    '综合所得应纳税所得额',
    '综合所得预估',
    '年度综合所得预估',
  ],
  bonus: ['拟发年终奖', '年终奖', '全年一次性奖金', '年终奖金', '奖金', '原拟发年终奖'],
  annualGross: ['年应发工资', '年度应发工资', '应发工资', '年度工资'],
  socialInsurance: ['年度个人社保公积金', '个人社保公积金', '社保公积金', '专项扣除', '年度专项扣除'],
  specialAdditional: ['专项附加扣除', '专项附加扣除合计', '年度专项附加扣除'],
  prepaidTax: ['年度已预缴个税', '已预缴个税', '已预缴税额', '已缴个税'],
  children: ['子女教育', '子女教育扣除'],
  education: ['继续教育'],
  mortgage: ['住房贷款利息', '房贷利息', '住房贷款'],
  rent: ['住房租金'],
  elder: ['赡养老人'],
  infant: ['婴幼儿照护', '婴幼儿'],
  pension: ['个人养老金'],
} as const

export type FieldKey = keyof typeof FIELD_ALIASES

export interface ParsedPayroll {
  people: EmployeeInput[]
  skipped: number
  missingTaxable: number
}

export interface ImportNotice {
  tone: 'ok' | 'warn' | 'err'
  text: string
}

export function normHeader(value: unknown): string {
  return String(value ?? '')
    .replace(/\u3000/g, '')
    .replace(/\s+/g, '')
    .replace(/[*＊:：]/g, '')
    .trim()
}

function findColumn(headers: readonly string[], aliases: readonly string[]): number {
  const normalized = headers.map((header) => normHeader(header))
  for (const alias of aliases) {
    const index = normalized.indexOf(normHeader(alias))
    if (index >= 0) return index
  }
  for (const alias of aliases) {
    const key = normHeader(alias)
    if (key.length < 2) continue
    const index = normalized.findIndex((header) => header.includes(key))
    if (index >= 0) return index
  }
  return -1
}

function columnMap(headers: readonly string[]): Record<FieldKey, number> {
  return {
    name: findColumn(headers, FIELD_ALIASES.name),
    department: findColumn(headers, FIELD_ALIASES.department),
    role: findColumn(headers, FIELD_ALIASES.role),
    monthlySalary: findColumn(headers, FIELD_ALIASES.monthlySalary),
    annualTaxableIncome: findColumn(headers, FIELD_ALIASES.annualTaxableIncome),
    bonus: findColumn(headers, FIELD_ALIASES.bonus),
    annualGross: findColumn(headers, FIELD_ALIASES.annualGross),
    socialInsurance: findColumn(headers, FIELD_ALIASES.socialInsurance),
    specialAdditional: findColumn(headers, FIELD_ALIASES.specialAdditional),
    prepaidTax: findColumn(headers, FIELD_ALIASES.prepaidTax),
    children: findColumn(headers, FIELD_ALIASES.children),
    education: findColumn(headers, FIELD_ALIASES.education),
    mortgage: findColumn(headers, FIELD_ALIASES.mortgage),
    rent: findColumn(headers, FIELD_ALIASES.rent),
    elder: findColumn(headers, FIELD_ALIASES.elder),
    infant: findColumn(headers, FIELD_ALIASES.infant),
    pension: findColumn(headers, FIELD_ALIASES.pension),
  }
}

function cell(row: unknown[], index: number): unknown {
  if (index < 0) return ''
  return row[index] ?? ''
}

function isBlank(value: unknown): boolean {
  return String(value ?? '').trim() === ''
}

function aliasScore(header: string, aliases: readonly string[]): number {
  let best = 0
  for (const alias of aliases) {
    const key = normHeader(alias)
    if (!key) continue
    if (header === key) best = Math.max(best, 100 + key.length)
    else if (header.includes(key) || (key.includes(header) && header.length >= 4)) best = Math.max(best, 40 + Math.min(header.length, key.length))
  }
  return best
}

export function suggestColumnMap(headers: readonly string[]): Partial<Record<FieldKey, number>> {
  const scored: Array<{ field: FieldKey; index: number; score: number }> = []
  headers.forEach((header, index) => {
    const normalized = normHeader(header)
    if (!normalized) return
    ;(Object.keys(FIELD_ALIASES) as FieldKey[]).forEach((field) => {
      const score = aliasScore(normalized, FIELD_ALIASES[field])
      if (score > 0) scored.push({ field, index, score })
    })
  })
  scored.sort((left, right) => right.score - left.score || left.index - right.index)
  const used = new Set<number>()
  const result: Partial<Record<FieldKey, number>> = {}
  for (const item of scored) {
    if (result[item.field] !== undefined || used.has(item.index)) continue
    result[item.field] = item.index
    used.add(item.index)
  }
  return result
}

export interface SheetPreview {
  headers: string[]
  headerRow: number
  matrix: unknown[][]
  suggested: Partial<Record<FieldKey, number>>
}

export const COLUMN_FIELDS: ReadonlyArray<{ key: FieldKey; label: string; required: boolean }> = [
  { key: 'name', label: '姓名', required: true },
  { key: 'bonus', label: '拟发年终奖', required: true },
  { key: 'department', label: '部门', required: false },
  { key: 'role', label: '岗位', required: false },
  { key: 'monthlySalary', label: '月薪', required: false },
  { key: 'annualTaxableIncome', label: '年度剩余应纳税所得额预估', required: false },
  { key: 'annualGross', label: '年应发工资', required: false },
  { key: 'socialInsurance', label: '年度个人社保公积金', required: false },
  { key: 'specialAdditional', label: '专项附加扣除', required: false },
  { key: 'children', label: '子女教育', required: false },
  { key: 'education', label: '继续教育', required: false },
  { key: 'mortgage', label: '住房贷款利息', required: false },
  { key: 'rent', label: '住房租金', required: false },
  { key: 'elder', label: '赡养老人', required: false },
  { key: 'infant', label: '婴幼儿照护', required: false },
  { key: 'pension', label: '个人养老金', required: false },
  { key: 'prepaidTax', label: '年度已预缴个税', required: false },
]

export function previewPayrollSheet(data: ArrayBuffer | Uint8Array | string): SheetPreview | null {
  const workbook = typeof data === 'string' ? read(data, { type: 'string' }) : read(data, { type: 'array' })
  const sheetName = workbook.SheetNames[0]
  if (!sheetName) return null
  const sheet = workbook.Sheets[sheetName]
  if (!sheet) return null
  const matrix = utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '', raw: true })
  if (matrix.length === 0) return null
  let headerRow = 0
  let bestScore = -1
  const scanLimit = Math.min(matrix.length, 8)
  for (let index = 0; index < scanLimit; index += 1) {
    const headers = (matrix[index] ?? []).map((item) => String(item ?? ''))
    if (headers.every((item) => normHeader(item) === '')) continue
    const suggested = suggestColumnMap(headers)
    const score = Object.keys(suggested).length + (suggested.name !== undefined ? 5 : 0) + (suggested.bonus !== undefined ? 5 : 0)
    if (score > bestScore) {
      bestScore = score
      headerRow = index
    }
  }
  const headers = (matrix[headerRow] ?? []).map((item) => String(item ?? '').trim())
  return { headers, headerRow, matrix, suggested: suggestColumnMap(headers) }
}

export function applyColumnMap(preview: SheetPreview, mapping: Partial<Record<FieldKey, number>>): ParsedPayroll {
  const columns = columnMap(preview.headers)
  ;(Object.keys(FIELD_ALIASES) as FieldKey[]).forEach((key) => {
    const chosen = mapping[key]
    columns[key] = chosen === undefined || chosen < 0 ? -1 : chosen
  })
  const headerAt = preview.headerRow
  const matrix = preview.matrix
  if (columns.name < 0 || columns.bonus < 0) return { people: [], skipped: 0, missingTaxable: 0 }

  const people: EmployeeInput[] = []
  let skipped = 0
  let missingTaxable = 0
  for (let index = headerAt + 1; index < matrix.length; index += 1) {
    const row = matrix[index] ?? []
    if (row.every((item) => isBlank(item))) continue
    const name = String(cell(row, columns.name) ?? '').trim()
    const bonus = parseMoney(cell(row, columns.bonus))
    const taxableRaw = cell(row, columns.annualTaxableIncome)
    const taxable = isBlank(taxableRaw) ? null : parseMoney(taxableRaw)
    const salaryRaw = cell(row, columns.monthlySalary)
    const salary = isBlank(salaryRaw) ? 0 : parseMoney(salaryRaw)
    if (!name || bonus === null || bonus < 0 || (!isBlank(taxableRaw) && taxable === null) || (!isBlank(salaryRaw) && salary === null)) {
      skipped += 1
      continue
    }
    const optional = (key: FieldKey): number | null => {
      const raw = cell(row, columns[key])
      if (columns[key] < 0 || isBlank(raw)) return null
      return parseMoney(raw)
    }
    const breakdownKeys = ['children', 'education', 'mortgage', 'rent', 'elder', 'infant', 'pension'] as const
    const breakdownPresent = breakdownKeys.some((key) => columns[key] >= 0 && !isBlank(cell(row, columns[key])))
    if (breakdownKeys.some((key) => columns[key] >= 0 && !isBlank(cell(row, columns[key])) && optional(key) === null)) {
      skipped += 1
      continue
    }
    const gross = optional('annualGross')
    const social = optional('socialInsurance')
    const special = optional('specialAdditional')
    const prepaid = optional('prepaidTax')
    if (
      (columns.annualGross >= 0 && !isBlank(cell(row, columns.annualGross)) && gross === null) ||
      (columns.socialInsurance >= 0 && !isBlank(cell(row, columns.socialInsurance)) && social === null) ||
      (columns.specialAdditional >= 0 && !isBlank(cell(row, columns.specialAdditional)) && special === null) ||
      (columns.prepaidTax >= 0 && !isBlank(cell(row, columns.prepaidTax)) && prepaid === null)
    ) {
      skipped += 1
      continue
    }
    if (taxable === null) missingTaxable += 1
    const breakdown: SpecialBreakdown | null = breakdownPresent
      ? {
          children: optional('children') ?? 0,
          education: optional('education') ?? 0,
          mortgage: optional('mortgage') ?? 0,
          rent: optional('rent') ?? 0,
          elder: optional('elder') ?? 0,
          infant: optional('infant') ?? 0,
          pension: optional('pension') ?? 0,
        }
      : null
    people.push({
      id: `imp-${people.length + 1}`,
      name,
      department: String(cell(row, columns.department) ?? '').trim() || '未填写',
      role: String(cell(row, columns.role) ?? '').trim() || '未填写',
      monthlySalary: Math.max(0, salary ?? 0),
      annualTaxableIncome: taxable ?? 0,
      bonus: normalizeBonus(bonus),
      annualGross: gross,
      socialInsurance: social,
      specialAdditional: special,
      specialBreakdown: breakdown,
      prepaidTax: prepaid,
    })
    if (people.length >= 2000) break
  }
  return { people, skipped, missingTaxable }
}

export function parsePayrollSheet(data: ArrayBuffer | Uint8Array | string): ParsedPayroll {
  const preview = previewPayrollSheet(data)
  if (!preview) return { people: [], skipped: 0, missingTaxable: 0 }
  return applyColumnMap(preview, preview.suggested)
}

export function describeImport(result: ParsedPayroll): ImportNotice {
  if (result.people.length === 0) {
    return {
      tone: 'err',
      text: '没有读到有效员工。请确认表头包含「姓名」和「拟发年终奖」，金额为数字。',
    }
  }
  const parts = [`已导入 ${result.people.length} 人。`]
  if (result.skipped > 0) parts.push(`另有 ${result.skipped} 行因缺少姓名、年终奖或金额无法识别而未导入。`)
  if (result.missingTaxable > 0) {
    parts.push(`${result.missingTaxable} 人未填年度剩余应纳税所得额预估，已按 0 测算。`)
  }
  const tone = result.skipped > 0 || result.missingTaxable > 0 ? 'warn' : 'ok'
  return { tone, text: parts.join('') }
}

export interface ExportSource {
  person: PersonRecord
  plan: PlanView
}

const INPUT_HEADERS = ['姓名', '部门', '岗位', '月薪', '年度综合应纳税所得额预估', '拟发年终奖'] as const

function withWidths(sheet: WorkSheet, widths: number[]): WorkSheet {
  sheet['!cols'] = widths.map((width) => ({ wch: width }))
  return sheet
}

export function buildInputSheet(people: readonly EmployeeInput[]): WorkSheet {
  const rows = people.map((person) => [
    person.name,
    person.department,
    person.role,
    normalizeMoney(person.monthlySalary),
    normalizeMoney(person.annualTaxableIncome),
    normalizeBonus(person.bonus),
  ])
  return withWidths(utils.aoa_to_sheet([[...INPUT_HEADERS], ...rows]), [14, 14, 14, 12, 28, 14])
}

export function buildInputWorkbook(people: readonly EmployeeInput[]): WorkBook {
  const workbook = utils.book_new()
  utils.book_append_sheet(workbook, buildInputSheet(people), '工资表')
  return workbook
}

const TEMPLATE_HEADERS = [
  '姓名',
  '部门',
  '岗位',
  '月薪',
  '年度剩余应纳税所得额预估',
  '拟发年终奖',
  '年应发工资',
  '年度个人社保公积金',
  '专项附加扣除',
  '子女教育',
  '继续教育',
  '住房贷款利息',
  '住房租金',
  '赡养老人',
  '婴幼儿照护',
  '个人养老金',
  '年度已预缴个税',
]

/** 给人事填写的空白模板。前两行示例可删，金额只保留数字。 */
export function buildTemplateWorkbook(): WorkBook {
  const rows = [
    ['第2行是表头。第3行和第4行是示例，导入前可以整行删除。金额只写数字，不要写元或万。年应发工资及后面的列，只在需要精确测算时填写。'],
    TEMPLATE_HEADERS,
    ['张*', '销售部', '销售经理', 25000, 180000, 36500, '', '', '', '', '', '', '', '', '', '', ''],
    ['吴*', '财务部', '出纳', 6500, -4000, 22000, 78000, 9000, 12000, 0, 0, 0, 0, 12000, 0, 0, 600],
  ]
  const sheet = withWidths(utils.aoa_to_sheet(rows), TEMPLATE_HEADERS.map(() => 18))
  const workbook = utils.book_new()
  utils.book_append_sheet(workbook, sheet, '工资表')
  return workbook
}

export function buildOptimizedSheet(rows: readonly ExportSource[], rules?: TaxRules): WorkSheet {
  const handling = rules ? excessLabel(rules) : '转入次月薪资'
  const precise = rules?.mode === 'precise'
  const headers = [
    '姓名',
    '部门',
    '岗位',
    '月薪',
    '年度剩余应纳税所得额预估',
    ...(precise
      ? [
          '年应发工资',
          '年度个人社保公积金',
          '专项附加扣除',
          '子女教育',
          '继续教育',
          '住房贷款利息',
          '住房租金',
          '赡养老人',
          '婴幼儿照护',
          '个人养老金',
          '年度已预缴个税',
          '测算年度剩余应纳税所得额',
        ]
      : []),
    '原拟发年终奖',
    '建议年终奖',
    `建议${handling}`,
    '建议计税方式',
    '优化前个税',
    '优化后个税',
    '优化前税后到手',
    '优化后税后到手',
    '优化后多到手',
    ...(precise ? ['优化后汇算应补退'] : []),
    '状态',
    '优化建议',
  ]
  const body = rows.map((row) => {
    const person = row.person
    const taxable = rules ? effectiveTaxable(person, rules) : person.annualTaxableIncome
    const preciseCells = precise
      ? [
          person.annualGross ?? '',
          person.socialInsurance ?? '',
          person.specialAdditional ?? '',
          person.specialBreakdown?.children ?? '',
          person.specialBreakdown?.education ?? '',
          person.specialBreakdown?.mortgage ?? '',
          person.specialBreakdown?.rent ?? '',
          person.specialBreakdown?.elder ?? '',
          person.specialBreakdown?.infant ?? '',
          person.specialBreakdown?.pension ?? '',
          person.prepaidTax ?? '',
          taxable,
        ]
      : []
    const settlement =
      rules && precise
        ? settlementAmount(taxable, row.plan.afterBonus, row.plan.method, person.prepaidTax ?? 0, rules)
        : null
    return [
      person.name,
      person.department,
      person.role,
      normalizeMoney(person.monthlySalary),
      normalizeMoney(person.annualTaxableIncome),
      ...preciseCells,
      row.plan.beforeBonus,
      row.plan.afterBonus,
      row.plan.excess,
      METHOD_LABEL[row.plan.method],
      row.plan.taxBefore,
      row.plan.taxAfter,
      row.plan.takeHomeBefore,
      row.plan.takeHomeAfter,
      row.plan.extraTakeHome,
      ...(settlement === null ? [] : [settlement]),
      STATUS_LABEL[row.plan.status],
      row.plan.advice,
    ]
  })
  return withWidths(
    utils.aoa_to_sheet([headers, ...body]),
    headers.map((header) => Math.max(header.length * 2, 12)),
  )
}

export function buildOptimizedWorkbook(rows: readonly ExportSource[], rules?: TaxRules): WorkBook {
  const workbook = utils.book_new()
  utils.book_append_sheet(workbook, buildOptimizedSheet(rows, rules), '优化方案')
  return workbook
}

export function workbookBytes(workbook: WorkBook): Uint8Array {
  const out: unknown = write(workbook, { bookType: 'xlsx', type: 'array' })
  if (out instanceof Uint8Array) return out
  if (out instanceof ArrayBuffer) return new Uint8Array(out)
  if (Array.isArray(out)) return Uint8Array.from(out as number[])
  throw new Error('无法生成表格文件')
}
