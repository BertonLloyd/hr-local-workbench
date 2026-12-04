export function roundMoney(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function finiteNumber(value: number): number {
  return Number.isFinite(value) ? value : 0;
}

export function formatYuan(value: number): string {
  if (!Number.isFinite(value)) return "—";
  const rounded = roundMoney(value);
  const negative = rounded < 0;
  const abs = Math.abs(rounded);
  const digits = Math.abs(abs - Math.round(abs)) < 0.001 ? 0 : 2;
  const text = abs.toLocaleString("zh-CN", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  return negative ? `-${text}` : text;
}

export function formatHours(value: number): string {
  if (!Number.isFinite(value)) return "—";
  const rounded = Math.round(value * 100) / 100;
  return rounded.toLocaleString("zh-CN", { maximumFractionDigits: 2 });
}

export function formatLimit(value: number): string {
  if (!Number.isFinite(value)) return "0";
  const rounded = Math.round(value * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

export function formatRate(value: number): string {
  if (!Number.isFinite(value)) return "—";
  const rounded = Math.round(value * 10000) / 10000;
  return rounded.toLocaleString("zh-CN", { maximumFractionDigits: 4 });
}
