import type { SpanKind } from "../types";

export function formatSpan(avg: number): string {
  return (Math.round(avg * 10) / 10).toFixed(1);
}

export function formatPct(ratio: number): string {
  return `${(Math.round(ratio * 1000) / 10).toFixed(1)}%`;
}

export function formatLimit(ratio: number): string {
  const pct = Math.round(ratio * 1000) / 10;
  return Number.isInteger(pct) ? `${pct}%` : `${pct.toFixed(1)}%`;
}

export function formatMoney(value: number): string {
  return new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 2 }).format(value);
}

export function headcountSentence(total: number, depth: number, maxDepth: number): string {
  const mark = depth > maxDepth ? "🔴 超标" : "🟢 达标";
  return `${total}人 ｜ 最深 ${depth} 层 ${mark}`;
}

export function spanSentence(avg: number | null, officerRatio: number, limit: number): string {
  const avgText = avg == null ? "—" : formatSpan(avg);
  const mark = officerRatio > limit ? "🔴 偏高" : "🟢 正常";
  return `平均 1:${avgText} ｜ 管理者占 ${formatPct(officerRatio)} ${mark}`;
}

export function anomalySentence(narrow: number, wide: number): string {
  return `发现 ${narrow} 处管理过窄、${wide} 处管理过宽！`;
}

export function potentialSentence(micro: number, minSpan: number, newDepth: number, oldDepth: number): string {
  if (micro <= 0) return "当前没有可合并的微团队";
  const reduced = newDepth < oldDepth;
  if (minSpan === 3) {
    return reduced
      ? `合并 ${micro} 个 1–2 人微团队可压平至 ${newDepth} 层`
      : `合并 ${micro} 个 1–2 人微团队后，最深仍为 ${newDepth} 层`;
  }
  const band = `不足 ${minSpan} 人`;
  return reduced
    ? `合并 ${micro} 个${band}的微团队可压平至 ${newDepth} 层`
    : `合并 ${micro} 个${band}的微团队后，最深仍为 ${newDepth} 层`;
}

export function salarySentence(ratio: number | null): string {
  if (ratio == null) return "未提供月薪，暂不计算管理层薪酬占总薪酬比例";
  return `管理层薪酬占总薪酬比例 ${formatPct(ratio)}`;
}

export function spanWarning(kind: SpanKind, direct: number, minSpan = 3): string {
  if (kind === "narrow") {
    if (minSpan === 3 || direct <= 2) return NARROW_BAND_PHRASE;
    return `⚠️ 仅管 ${direct} 人，存在虚设管理岗风险`;
  }
  if (kind === "wide") return `⚠️ 直管 ${direct} 人，管理失控风险`;
  return "";
}

export const NARROW_BAND_PHRASE = "⚠️ 仅管 1–2 人，存在虚设管理岗风险";
