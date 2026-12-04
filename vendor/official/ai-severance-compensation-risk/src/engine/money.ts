/** 金额以元为单位，比较和合计先换算成分，避免二进制小数把卡片、明细和图算成两个数。 */

export function roundYuan(value: number): number {
  if (!Number.isFinite(value)) return value;
  const sign = value < 0 ? -1 : 1;
  const fen = Math.round(Math.abs(value) * 100 + 1e-8);
  return (sign * fen) / 100;
}

export function yuanToFen(value: number): number {
  return Math.round(roundYuan(value) * 100);
}

export function fenToYuan(fen: number): number {
  return fen / 100;
}

export function sumYuan(values: number[]): number {
  const fen = values.reduce((total, value) => total + yuanToFen(value), 0);
  return fenToYuan(fen);
}

/** 只接受完整的非负十进制数字。半截输入（空、12.、1e5）保持原值，不改写成 1，也不设 1000 上限。 */
export function commitNumericDraft(draft: string, previous: number): number {
  const text = draft.trim();
  if (!/^\d+(\.\d+)?$/.test(text)) return previous;
  const value = Number(text);
  if (!Number.isFinite(value)) return previous;
  return value;
}

export function formatYuan(value: number): string {
  if (!Number.isFinite(value)) return "—";
  const negative = value < 0;
  const fen = Math.abs(yuanToFen(value));
  const yuan = Math.floor(fen / 100);
  const cents = fen % 100;
  const body = yuan.toLocaleString("zh-CN");
  const text = cents === 0 ? body : `${body}.${String(cents).padStart(2, "0")}`;
  return `${negative ? "-" : ""}¥${text}`;
}

export function savedPhrase(value: number): string {
  return `可止损省下 ${formatYuan(value)}`;
}

export function formatExtra(extra: number): string {
  if (!Number.isFinite(extra)) return "0";
  const rounded = roundYuan(extra);
  if (Number.isInteger(rounded)) return String(rounded);
  return String(rounded);
}

export function nPlusLabel(extra: number): string {
  if (roundYuan(extra) === 0) return "N";
  return `N+${formatExtra(extra)}`;
}
