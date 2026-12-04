export function pad(n: number): string {
  return String(n).padStart(2, "0");
}

export function iso(year: number, month: number, day: number): string {
  return `${year}-${pad(month)}-${pad(day)}`;
}

export function lastDay(year: number, month: number): string {
  const dt = new Date(Date.UTC(year, month, 0));
  return iso(year, month, dt.getUTCDate());
}

export function employedOn(hireDate: string, leaveDate: string | null, day: string): boolean {
  if (hireDate > day) return false;
  if (leaveDate !== null && leaveDate < day) return false;
  return true;
}

export function overlapsMonth(
  hireDate: string,
  leaveDate: string | null,
  year: number,
  month: number,
): boolean {
  const start = iso(year, month, 1);
  const end = lastDay(year, month);
  if (hireDate > end) return false;
  if (leaveDate !== null && leaveDate < start) return false;
  return true;
}

export function tenureMonths(hireDate: string, asOf: string): number {
  const [hy, hm, hd] = hireDate.split("-").map(Number);
  const [ay, am, ad] = asOf.split("-").map(Number);
  let months = (ay - hy) * 12 + (am - hm);
  if (ad < hd) months -= 1;
  return Math.max(0, months);
}

export const QUARTER_NAME: Record<1 | 2 | 3 | 4, string> = {
  1: "第一季度",
  2: "第二季度",
  3: "第三季度",
  4: "第四季度",
};
