import * as XLSX from 'xlsx'
import { SCHEME_META } from './copy.ts'
import { formatYuan } from './format.ts'
import { cellToString } from './parse.ts'
import type { Person } from './types.ts'
import type { Dashboard } from './view.ts'

export interface RawSheet {
  headers: string[]
  rows: unknown[][]
  error: string
}

function decodeCsv(data: ArrayBuffer): string {
  const utf8 = new TextDecoder('utf-8', { fatal: false }).decode(data)
  if (!utf8.includes('\uFFFD')) return utf8
  try {
    return new TextDecoder('gb18030').decode(data)
  } catch {
    return utf8
  }
}

export function readTable(data: ArrayBuffer, filename: string): RawSheet {
  const lower = filename.toLowerCase()
  const workbook =
    lower.endsWith('.csv') || lower.endsWith('.txt')
      ? XLSX.read(decodeCsv(data), { type: 'string' })
      : XLSX.read(data, { type: 'array' })
  const name = workbook.SheetNames[0]
  if (!name) return { headers: [], rows: [], error: '文件里没有工作表。' }
  const sheet = workbook.Sheets[name]
  if (!sheet) return { headers: [], rows: [], error: '文件里没有工作表。' }
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    raw: true,
    defval: '',
    blankrows: true,
  })
  if (matrix.length === 0) return { headers: [], rows: [], error: '表格是空的。' }
  const headers = (matrix[0] ?? []).map((cell) => cellToString(cell).trim())
  const rows = matrix.slice(1).map((row) => {
    const list = Array.isArray(row) ? row : []
    const width = Math.max(headers.length, list.length)
    return Array.from({ length: width }, (_, index) => list[index] ?? '')
  })
  return { headers, rows, error: '' }
}

export function teamTemplate(): XLSX.WorkBook {
  const workbook = XLSX.utils.book_new()
  const sheet = XLSX.utils.aoa_to_sheet([
    ['姓名', '职级', '月薪'],
    ['同岗甲', 'P8', 40000],
    ['同岗乙', 'P8', 42000],
  ])
  XLSX.utils.book_append_sheet(workbook, sheet, '同岗月薪')
  return workbook
}

export function bandTemplate(): XLSX.WorkBook {
  const workbook = XLSX.utils.book_new()
  const sheet = XLSX.utils.aoa_to_sheet([
    ['职级', 'P25', 'P50', 'P75', 'P90'],
    ['P8', 30000, 36000, 44000, 56000],
  ])
  XLSX.utils.book_append_sheet(workbook, sheet, '岗位宽带')
  return workbook
}

export function exportWorkbook(view: Dashboard, team: Person[]): XLSX.WorkBook {
  const workbook = XLSX.utils.book_new()
  const summary = [
    ['项目', ...view.schemes.map((item) => SCHEME_META[item.id].name)],
    ['首年现金总包', ...view.schemes.map((item) => item.year1Cash)],
    ['年化全口径总包', ...view.schemes.map((item) => item.year1Total)],
    ['年度总用工成本', ...view.schemes.map((item) => item.employerCost)],
    ['倒挂人数', ...view.schemes.map((item) => item.inversionCount)],
    ['最高倒挂（元/月）', ...view.schemes.map((item) => item.inversionMaxGap)],
  ]
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(summary), '方案汇总')
  const years = [
    ['年份', '固定现金', '年终奖', '签约奖', '股票期权归属价值'],
    ...view.active.years.map((year, index) => [index + 1, year.fixed, year.bonus, year.signOn, year.equity]),
  ]
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(years), '四年结构')
  const roster = [
    ['姓名', '职级', '月薪'],
    ...team.map((person) => [person.name, person.grade, person.monthly]),
  ]
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(roster), '同岗月薪')
  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.aoa_to_sheet([
      ['说明', view.policyLine],
      ['当前首年现金', formatYuan(view.active.year1Cash)],
    ]),
    '口径',
  )
  return workbook
}

export function workbookToBytes(workbook: XLSX.WorkBook): ArrayBuffer {
  const output = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer | Uint8Array
  if (output instanceof ArrayBuffer) return output.slice(0)
  const copy = new Uint8Array(output.byteLength)
  copy.set(output)
  return copy.buffer
}

export function downloadWorkbook(workbook: XLSX.WorkBook, filename: string): void {
  const bytes = workbookToBytes(workbook)
  const blob = new Blob([bytes], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

export function downloadJson(filename: string, value: unknown): void {
  const blob = new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}
