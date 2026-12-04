import type { FieldSpec } from './columns.ts'
import { cellToString, parseSalary } from './parse.ts'
import type { BandRow, Person } from './types.ts'

export interface PreviewCell {
  raw: string
  text: string
  value: number | null
}

export interface PreviewRow {
  rowNumber: number
  cells: Record<string, PreviewCell>
  errors: string[]
}

function readCell(row: unknown[], index: number | null): unknown {
  if (index == null || index < 0 || index >= row.length) return ''
  return row[index]
}

/** 预览行数与数据行数相同，不截断合法数字。 */
export function buildImportPreview(
  rows: unknown[][],
  mapping: Record<string, number | null>,
  fields: FieldSpec[],
): PreviewRow[] {
  return rows.map((row, index) => {
    const source = Array.isArray(row) ? row : []
    const errors: string[] = []
    const cells: Record<string, PreviewCell> = {}
    for (const field of fields) {
      const rawValue = readCell(source, mapping[field.key] ?? null)
      const raw = cellToString(rawValue).trim()
      if (field.kind === 'text') {
        cells[field.key] = { raw, text: raw, value: null }
        if (field.required && !raw) errors.push(`缺少${field.label}。`)
      } else if (!raw) {
        cells[field.key] = { raw, text: '', value: null }
        if (field.required) errors.push(`${field.label}是空的。`)
      } else {
        const parsed = parseSalary(rawValue)
        if (!parsed.ok || parsed.value == null) {
          cells[field.key] = { raw, text: raw, value: null }
          errors.push(`${field.label}无法识别，原始内容是「${raw}」。`)
        } else if (parsed.value < 0) {
          cells[field.key] = { raw, text: raw, value: parsed.value }
          errors.push(`${field.label}不能为负数，原始内容是「${raw}」。`)
        } else {
          cells[field.key] = { raw, text: String(parsed.value), value: parsed.value }
        }
      }
    }
    return { rowNumber: index + 2, cells, errors }
  })
}

export function peopleFromPreview(rows: PreviewRow[], createId: (index: number) => string): { people: Person[]; skipped: number } {
  const people: Person[] = []
  let skipped = 0
  rows.forEach((row, index) => {
    const monthly = row.cells.monthly?.value
    const name = row.cells.name?.text ?? ''
    const grade = row.cells.grade?.text ?? ''
    if (row.errors.length > 0 || monthly == null || !name || !grade) {
      skipped += 1
      return
    }
    people.push({ id: createId(index), name, grade, monthly })
  })
  return { people, skipped }
}

export function bandsFromPreview(rows: PreviewRow[]): { bands: BandRow[]; skipped: number } {
  const bands: BandRow[] = []
  let skipped = 0
  for (const row of rows) {
    const grade = row.cells.grade?.text ?? ''
    const p25 = row.cells.p25?.value
    const p50 = row.cells.p50?.value
    const p75 = row.cells.p75?.value
    const p90 = row.cells.p90?.value
    if (row.errors.length > 0 || !grade || p25 == null || p50 == null || p75 == null || p90 == null) {
      skipped += 1
      continue
    }
    bands.push({ grade, p25, p50, p75, p90 })
  }
  return { bands, skipped }
}
