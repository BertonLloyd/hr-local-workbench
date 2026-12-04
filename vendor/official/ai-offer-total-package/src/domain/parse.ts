export interface ParseResult {
  ok: boolean
  value: number | null
  reason: string
}

function fail(reason: string): ParseResult {
  return { ok: false, value: null, reason }
}

function normalizeText(input: string): string {
  return input
    .trim()
    .replace(/[０-９]/g, (char) => String.fromCharCode(char.charCodeAt(0) - 0xff10 + 0x30))
    .replace(/．/g, '.')
    .replace(/－/g, '-')
    .replace(/，/g, '')
    .replace(/,/g, '')
    .replace(/\s/g, '')
}

/** 保留完整数字，不截断小数，也不把「万」只取整数部分。 */
export function parseSalary(input: unknown): ParseResult {
  if (typeof input === 'number') {
    if (!Number.isFinite(input)) return fail('不是有效数字')
    return { ok: true, value: input, reason: '' }
  }
  if (input == null) return fail('空值')
  let text = normalizeText(String(input))
  if (!text) return fail('空值')
  text = text.replace(/元|￥|¥/g, '')
  let multiplier = 1
  if (text.endsWith('万')) {
    multiplier = 10000
    text = text.slice(0, -1)
  } else if (text.endsWith('千')) {
    multiplier = 1000
    text = text.slice(0, -1)
  }
  if (!/^-?\d+(\.\d+)?$/.test(text)) return fail('无法识别')
  const value = Number(text) * multiplier
  if (!Number.isFinite(value)) return fail('超出范围')
  return { ok: true, value, reason: '' }
}

export function parseYears(input: unknown): ParseResult {
  if (typeof input === 'number') {
    if (!Number.isFinite(input)) return fail('不是有效数字')
    return { ok: true, value: input, reason: '' }
  }
  if (input == null) return fail('空值')
  let text = normalizeText(String(input)).replace(/年/g, '')
  if (!text) return fail('空值')
  if (!/^-?\d+(\.\d+)?$/.test(text)) return fail('无法识别')
  const value = Number(text)
  if (!Number.isFinite(value)) return fail('超出范围')
  return { ok: true, value, reason: '' }
}

export function cellToString(value: unknown): string {
  if (value == null) return ''
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return ''
    return Object.is(value, -0) ? '0' : String(value)
  }
  return String(value)
}
