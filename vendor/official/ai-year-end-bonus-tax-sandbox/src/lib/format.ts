import { round2 } from './money.ts'

export function formatNumber(value: number): string {
  const rounded = round2(value)
  const negative = rounded < 0
  const [intPart, decPart] = Math.abs(rounded).toFixed(2).split('.')
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  const body = decPart === '00' ? grouped : `${grouped}.${decPart}`
  return negative ? `-${body}` : body
}

export function formatYuan(value: number): string {
  return `¥${formatNumber(value)}`
}

export function formatSignedYuan(value: number): string {
  const rounded = round2(value)
  if (rounded > 0) return `+¥${formatNumber(rounded)}`
  if (rounded < 0) return `-¥${formatNumber(Math.abs(rounded))}`
  return '¥0'
}

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ')
}
