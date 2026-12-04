export interface FieldSpec {
  key: string
  label: string
  kind: 'text' | 'money'
  required?: boolean
  synonyms: string[]
}

export const TEAM_FIELDS: FieldSpec[] = [
  { key: 'name', label: '姓名', kind: 'text', required: true, synonyms: ['员工姓名', '姓名', '代号', '同事'] },
  { key: 'grade', label: '职级', kind: 'text', required: true, synonyms: ['岗级', '职级', '级别'] },
  { key: 'monthly', label: '月薪', kind: 'money', required: true, synonyms: ['月薪', '基本工资', '月基本工资', '底薪'] },
]

export const BAND_FIELDS: FieldSpec[] = [
  { key: 'grade', label: '职级', kind: 'text', required: true, synonyms: ['职级', '岗级', '级别'] },
  { key: 'p25', label: 'P25', kind: 'money', required: true, synonyms: ['P25', 'p25'] },
  { key: 'p50', label: 'P50', kind: 'money', required: true, synonyms: ['P50', 'p50', '中位'] },
  { key: 'p75', label: 'P75', kind: 'money', required: true, synonyms: ['P75', 'p75'] },
  { key: 'p90', label: 'P90', kind: 'money', required: true, synonyms: ['P90', 'p90'] },
]

function compact(value: string): string {
  return value.replace(/\s/g, '').replace(/[（）()]/g, '').toLowerCase()
}

export function autoMapColumns(headers: string[], fields: FieldSpec[]): Record<string, number | null> {
  const mapping: Record<string, number | null> = {}
  for (const field of fields) mapping[field.key] = null
  const pairs: { key: string; index: number; score: number }[] = []
  headers.forEach((header, index) => {
    const text = compact(header)
    if (!text) return
    for (const field of fields) {
      for (const synonym of field.synonyms) {
        const token = compact(synonym)
        if (!token) continue
        if (text === token) pairs.push({ key: field.key, index, score: 1000 + token.length })
        else if (text.includes(token)) pairs.push({ key: field.key, index, score: token.length })
      }
    }
  })
  pairs.sort((left, right) => right.score - left.score || left.index - right.index)
  const usedColumns = new Set<number>()
  const usedFields = new Set<string>()
  for (const pair of pairs) {
    if (usedColumns.has(pair.index) || usedFields.has(pair.key)) continue
    mapping[pair.key] = pair.index
    usedColumns.add(pair.index)
    usedFields.add(pair.key)
  }
  return mapping
}
