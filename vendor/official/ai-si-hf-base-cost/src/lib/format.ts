function groupInteger(value: string): string {
  return value.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

export function formatYuan(cents: number): string {
  const rounded = Math.round(cents);
  const neg = rounded < 0;
  const abs = Math.abs(rounded);
  const yuan = Math.trunc(abs / 100);
  const fen = abs % 100;
  const body = groupInteger(String(yuan)) + `.${String(fen).padStart(2, "0")}`;
  return `${neg ? "-" : ""}¥${body}`;
}

export function formatSignedYuan(cents: number): string {
  if (Math.round(cents) > 0) return `+${formatYuan(cents)}`;
  return formatYuan(cents);
}

export function formatMonthlyDelta(cents: number): string {
  return `${formatSignedYuan(cents)} / 月`;
}

export function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return "—";
  const negative = value < 0;
  const abs = Math.abs(value);
  const fixed = (Math.round(abs * 100) / 100).toFixed(2);
  const [intPart, dec] = fixed.split(".");
  const body = groupInteger(intPart ?? "0") + (dec === "00" ? "" : `.${dec}`);
  return `${negative ? "-" : ""}${body}`;
}

export function centsToYuan(cents: number): number {
  return Math.round(cents) / 100;
}
