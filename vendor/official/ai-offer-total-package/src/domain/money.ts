/** 金额统一到分，避免二进制小数在汇总时越差越多。 */
export function roundMoney(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.round((value + Number.EPSILON) * 100) / 100
}
