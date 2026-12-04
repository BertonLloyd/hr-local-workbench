import { roundMoney } from './money.ts'

export function formatYuan(value: number): string {
  const rounded = roundMoney(value)
  const negative = rounded < 0
  const [intRaw, dec] = Math.abs(rounded).toFixed(2).split('.')
  const intPart = (intRaw ?? '0').replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  const body = dec === '00' ? intPart : `${intPart}.${dec ?? '00'}`
  return negative ? `-${body}` : body
}

export function formatCr(value: number): string {
  if (!Number.isFinite(value)) return '—'
  return value.toFixed(2)
}

export function formatPct(value: number, digits = 1): string {
  if (!Number.isFinite(value)) return '—'
  return `${(value * 100).toFixed(digits)}%`
}

export function formatCount(value: number): string {
  if (!Number.isFinite(value)) return '—'
  return String(Math.round(value))
}
