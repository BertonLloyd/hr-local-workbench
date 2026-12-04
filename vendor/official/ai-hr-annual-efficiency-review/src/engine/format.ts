import type { Employee, LedgerSource, Light } from "./types";

export function round1(n: number): number {
  if (!Number.isFinite(n)) return n;
  const scaled = n * 10;
  const nudged = scaled >= 0 ? scaled + 1e-8 : scaled - 1e-8;
  return Math.round(nudged) / 10;
}

export function formatPercentPoint(point: number): string {
  const text = round1(point).toFixed(1);
  return `${text.endsWith(".0") ? text.slice(0, -2) : text}%`;
}

export function formatPercentRatio(ratio: number | null): string {
  if (ratio === null || !Number.isFinite(ratio)) return "—";
  return formatPercentPoint(ratio * 100);
}

export function formatDays(days: number | null): string {
  if (days === null || !Number.isFinite(days)) return "—";
  const rounded = round1(days);
  if (Number.isInteger(rounded)) return `${rounded.toFixed(0)}天`;
  return `${rounded.toFixed(1)}天`;
}

export function formatYuan(amount: number): string {
  if (!Number.isFinite(amount)) return "—";
  const sign = amount < 0 ? "-" : "";
  const value = Math.abs(amount);
  if (value >= 10000) {
    const text = (value / 10000).toLocaleString("zh-CN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    return `${sign}${text}万元`;
  }
  return `${sign}${Math.round(value).toLocaleString("zh-CN")}元`;
}

export function formatCount(count: number): string {
  return `${count.toLocaleString("zh-CN")}人`;
}

export function maskName(name: string): string {
  const chars = Array.from(name.trim());
  if (chars.length === 0) return "未具名";
  if (chars.length === 1) return `${chars[0]}*`;
  return `${chars[0]}*${chars[chars.length - 1]}`;
}

export function displayPersonName(
  person: Pick<Employee, "id" | "name">,
  source: LedgerSource,
): string {
  if (source === "import") return person.name;
  return `${maskName(person.name)} · ${person.id}`;
}

export function lightLabel(light: Light | null): string {
  if (light === "健康") return "健康";
  if (light === "关注") return "关注";
  if (light === "预警") return "预警";
  return "暂无";
}
