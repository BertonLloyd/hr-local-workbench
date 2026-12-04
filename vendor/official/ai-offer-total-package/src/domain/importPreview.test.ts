import { describe, expect, it } from 'vitest'
import { TEAM_FIELDS, autoMapColumns } from './columns.ts'
import { buildImportPreview, peopleFromPreview } from './importPreview.ts'

describe('智能列映射预览', () => {
  it('识别同岗月薪表，并列出全部行', () => {
    const mapping = autoMapColumns(['员工姓名', '岗级', '基本工资（月）'], TEAM_FIELDS)
    expect(mapping.name).toBe(0)
    expect(mapping.grade).toBe(1)
    expect(mapping.monthly).toBe(2)
    const rows: unknown[][] = Array.from({ length: 120 }, (_, index) => [
      `同事${index + 1}`,
      'P8',
      index === 0 ? '45,001.25' : 20000 + index * 100,
    ])
    rows.push(['', 'P8', '面议'])
    const preview = buildImportPreview(rows, mapping, TEAM_FIELDS)
    expect(preview).toHaveLength(121)
    expect(preview[0]?.cells.monthly?.value).toBe(45001.25)
    expect(preview[120]?.errors.join('')).toContain('面议')
    const imported = peopleFromPreview(preview, (index) => `id-${index}`)
    expect(imported.people).toHaveLength(120)
    expect(imported.people[0]?.monthly).toBe(45001.25)
    expect(imported.skipped).toBe(1)
  })
})
