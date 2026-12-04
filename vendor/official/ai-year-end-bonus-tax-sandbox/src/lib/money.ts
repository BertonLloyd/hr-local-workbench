/** 金额以分为整数四舍五入，避免二进制小数把临界点判偏。 */
export function toCents(yuan: number): number {
  if (!Number.isFinite(yuan)) return 0
  const sign = yuan < 0 ? -1 : 1
  return sign * Math.round(Math.abs(yuan) * 100 + 1e-8)
}

export function fromCents(cents: number): number {
  return cents / 100
}

export function round2(yuan: number): number {
  return fromCents(toCents(yuan))
}

export function normalizeMoney(value: number): number {
  if (!Number.isFinite(value)) return 0
  return round2(value)
}

export function normalizeBonus(value: number): number {
  if (!(value > 0) || !Number.isFinite(value)) return 0
  return round2(value)
}

export function parseMoney(value: unknown): number | null {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return null
    return round2(value)
  }
  if (typeof value !== 'string') return null
  let text = value.trim()
  if (!text) return null
  text = text.replace(/[０-９]/g, (char) => String.fromCharCode(char.charCodeAt(0) - 0xfee0))
  text = text.replace(/．/g, '.')
  let negative = false
  if (text.startsWith('（') && text.endsWith('）')) {
    negative = true
    text = text.slice(1, -1).trim()
  }
  if (text.startsWith('(') && text.endsWith(')')) {
    negative = true
    text = text.slice(1, -1).trim()
  }
  text = text.replace(/[￥¥,\s，元]/g, '')
  if (text.startsWith('+') || text.startsWith('＋')) text = text.slice(1)
  if (text.startsWith('-') || text.startsWith('－') || text.startsWith('−')) {
    negative = !negative
    text = text.slice(1)
  }
  if (!/^\d+(\.\d+)?$/.test(text)) return null
  const amount = Number(text)
  if (!Number.isFinite(amount)) return null
  return round2(negative ? -amount : amount)
}
