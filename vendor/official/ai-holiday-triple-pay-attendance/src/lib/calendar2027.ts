export const CALENDAR_YEAR = 2027;

export interface HolidayMark {
  date: string;
  name: string;
  kind: "triple" | "rest" | "makeup";
}

/**
 * 2027 年国务院办公厅放假调休，叠加工具默认：春节除夕至初四计 300%。
 * 法定休假日原本是除夕至初三；正月初四默认多勾一天，可在规则里取消。
 */
export const HOLIDAY_MARKS: readonly HolidayMark[] = [
  { date: "2027-01-01", name: "元旦", kind: "triple" },
  { date: "2027-01-02", name: "元旦假期", kind: "rest" },
  { date: "2027-01-03", name: "元旦假期", kind: "rest" },
  { date: "2027-01-31", name: "春节调休上班", kind: "makeup" },
  { date: "2027-02-05", name: "除夕", kind: "triple" },
  { date: "2027-02-06", name: "春节初一", kind: "triple" },
  { date: "2027-02-07", name: "春节初二", kind: "triple" },
  { date: "2027-02-08", name: "春节初三", kind: "triple" },
  { date: "2027-02-09", name: "春节初四", kind: "triple" },
  { date: "2027-02-10", name: "春节初五", kind: "rest" },
  { date: "2027-02-11", name: "春节初六", kind: "rest" },
  { date: "2027-02-12", name: "春节初七", kind: "rest" },
  { date: "2027-02-13", name: "春节初八", kind: "rest" },
  { date: "2027-02-14", name: "春节调休上班", kind: "makeup" },
  { date: "2027-04-03", name: "清明假期", kind: "rest" },
  { date: "2027-04-04", name: "清明假期", kind: "rest" },
  { date: "2027-04-05", name: "清明节", kind: "triple" },
  { date: "2027-05-01", name: "劳动节", kind: "triple" },
  { date: "2027-05-02", name: "劳动节", kind: "triple" },
  { date: "2027-05-03", name: "劳动节假期", kind: "rest" },
  { date: "2027-05-04", name: "劳动节假期", kind: "rest" },
  { date: "2027-05-05", name: "劳动节假期", kind: "rest" },
  { date: "2027-05-08", name: "劳动节调休上班", kind: "makeup" },
  { date: "2027-06-09", name: "端午节", kind: "triple" },
  { date: "2027-09-15", name: "中秋节", kind: "triple" },
  { date: "2027-09-26", name: "国庆调休上班", kind: "makeup" },
  { date: "2027-10-01", name: "国庆节", kind: "triple" },
  { date: "2027-10-02", name: "国庆节", kind: "triple" },
  { date: "2027-10-03", name: "国庆节", kind: "triple" },
  { date: "2027-10-04", name: "国庆假期", kind: "rest" },
  { date: "2027-10-05", name: "国庆假期", kind: "rest" },
  { date: "2027-10-06", name: "国庆假期", kind: "rest" },
  { date: "2027-10-07", name: "国庆假期", kind: "rest" },
  { date: "2027-10-09", name: "国庆调休上班", kind: "makeup" },
];

const NAME_BY_DATE = new Map(HOLIDAY_MARKS.map((item) => [item.date, item.name]));

export function datesOf(kind: HolidayMark["kind"]): string[] {
  return HOLIDAY_MARKS.filter((item) => item.kind === kind).map((item) => item.date);
}

export function holidayName(date: string): string {
  return NAME_BY_DATE.get(date) ?? "";
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function monthCells(year: number, month: number): Array<{ iso: string; day: number } | null> {
  const weekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const offset = (weekday + 6) % 7;
  const count = daysInMonth(year, month);
  const cells: Array<{ iso: string; day: number } | null> = Array.from({ length: offset }, () => null);
  for (let day = 1; day <= count; day += 1) {
    const iso = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    cells.push({ iso, day });
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export const WEEKDAY_LABELS = ["一", "二", "三", "四", "五", "六", "日"] as const;

export const MONTH_LABELS = ["1月", "2月", "3月", "4月", "5月", "6月", "7月", "8月", "9月", "10月", "11月", "12月"] as const;
