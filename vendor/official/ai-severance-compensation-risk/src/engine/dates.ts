export interface YMD {
  y: number;
  m: number;
  d: number;
}

export interface CalendarSpan {
  years: number;
  months: number;
  days: number;
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function parseISODate(value: string): YMD | null {
  const matched = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!matched) return null;
  const y = Number(matched[1]);
  const m = Number(matched[2]);
  const d = Number(matched[3]);
  if (m < 1 || m > 12) return null;
  if (d < 1 || d > daysInMonth(y, m)) return null;
  return { y, m, d };
}

export function formatISODate(date: YMD): string {
  const month = String(date.m).padStart(2, "0");
  const day = String(date.d).padStart(2, "0");
  return `${date.y}-${month}-${day}`;
}

export function compareYMD(a: YMD, b: YMD): number {
  if (a.y !== b.y) return a.y - b.y;
  if (a.m !== b.m) return a.m - b.m;
  return a.d - b.d;
}

/**
 * 计划离职日减入职日的公历间隔。
 * 零头天数不进位成整月：1 月 15 日到 7 月 14 日是 5 个月 29 天，不是 6 个月。
 * 同一天是 0 年 0 月 0 天。离职早于入职时返回 null。
 */
export function calendarSpan(start: YMD, end: YMD): CalendarSpan | null {
  if (compareYMD(end, start) < 0) return null;
  let years = end.y - start.y;
  let months = end.m - start.m;
  let days = end.d - start.d;
  if (days < 0) {
    months -= 1;
    const prevMonth = end.m === 1 ? 12 : end.m - 1;
    const prevYear = end.m === 1 ? end.y - 1 : end.y;
    days += daysInMonth(prevYear, prevMonth);
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }
  return { years, months, days };
}

/**
 * 《劳动合同法》第四十七条补偿月数。
 *
 * 1. 先取整年 years，再看未满一年的零头整月 months 和零头天数 days。
 * 2. months ≥ 6（含正好 6 个月）按 1 年，N 加 1。法律写「六个月以上」，含本数。
 * 3. 有零头但 months < 6，按半个月，N 加 0.5。只有几天、不够一个月，也是不满六个月。
 * 4. 入职日与离职日是同一天，N = 0。
 * 5. 这里不加 12 年上限。只有月平均工资高于当地三倍社平时，才另限 12 年。
 */
export function compensationMonths(span: CalendarSpan): number {
  let n = span.years;
  if (span.months >= 6) n += 1;
  else if (span.months > 0 || span.days > 0) n += 0.5;
  return n;
}

/** 已满的整月数，用于未签合同双倍工资。零头天数不算下一个月。 */
export function completedMonths(span: CalendarSpan): number {
  return span.years * 12 + span.months;
}
