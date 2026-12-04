/** 演示数据的统计截止月。固定口径，避免换月后同一份简历分数漂移。 */
export const AS_OF = "2026-12";

export function parseYearMonth(value: string): { y: number; m: number } | null {
  const matched = /^(\d{4})-(\d{2})$/.exec(value.trim());
  if (!matched) return null;
  const y = Number(matched[1]);
  const m = Number(matched[2]);
  if (m < 1 || m > 12) return null;
  return { y, m };
}

export function monthsBetween(start: string, end: string): number {
  const from = parseYearMonth(start);
  const to = parseYearMonth(end);
  if (!from || !to) return 0;
  return (to.y - from.y) * 12 + (to.m - from.m);
}

export function addMonths(ym: string, delta: number): string {
  const parsed = parseYearMonth(ym);
  if (!parsed) return ym;
  const total = parsed.y * 12 + (parsed.m - 1) + delta;
  const y = Math.floor(total / 12);
  const m = (total % 12) + 1;
  return `${y}-${String(m).padStart(2, "0")}`;
}

export function formatYears(years: number): string {
  const rounded = Math.round(years * 10) / 10;
  if (Number.isInteger(rounded)) return String(rounded);
  return rounded.toFixed(1);
}

export function formatPoints(points: number): string {
  const rounded = Math.round(points * 10) / 10;
  if (Number.isInteger(rounded)) return String(rounded);
  return rounded.toFixed(1);
}

export function formatMoney(amount: number): string {
  return Math.round(amount).toLocaleString("zh-CN");
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
