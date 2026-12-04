import { formatDays, formatPercentPoint, formatPercentRatio, formatYuan } from "./format";
import type { CycleCell, RateCell, Snapshot } from "./metrics";
import type { Rules } from "./types";

export interface NarrativeItem {
  text: string;
  tone: "good" | "bad" | "watch";
}

export interface Narrative {
  highlights: NarrativeItem[];
  risks: NarrativeItem[];
  suggestions: NarrativeItem[];
}

function toneOfLight(light: RateCell["light"] | CycleCell["light"]): NarrativeItem["tone"] {
  if (light === "预警") return "bad";
  if (light === "关注") return "watch";
  return "good";
}

function take3(items: NarrativeItem[], fallback: NarrativeItem[]): NarrativeItem[] {
  const result = [...items];
  for (const item of fallback) {
    if (result.length >= 3) break;
    if (!result.some((current) => current.text === item.text)) result.push(item);
  }
  return result.slice(0, 3);
}

export function buildNarrative(
  snapshot: Snapshot,
  quarters: RateCell[],
  cycles: CycleCell[],
  rules: Rules,
): Narrative {
  const highlights: NarrativeItem[] = [];
  if (snapshot.perCapitaLift !== null && snapshot.perCapitaLift >= 0) {
    const lead = snapshot.liftCaption === "12月较1月" ? "全年人均产值提升" : "人均产值提升";
    highlights.push({
      tone: snapshot.perCapitaLift * 100 >= rules.thresholds.productivityTarget ? "good" : "watch",
      text: `${lead} ${formatPercentRatio(snapshot.perCapitaLift)}，12月人均产值 ${formatYuan(snapshot.perCapitaEnd ?? 0)}（${snapshot.liftCaption}）`,
    });
  }
  if (snapshot.laborCostRate !== null) {
    const healthy = snapshot.laborCostRate * 100 < rules.thresholds.laborCostRed;
    if (healthy) {
      highlights.push({
        tone: "good",
        text: `年度人工总成本 ${formatYuan(snapshot.laborCost)}，人工成本率 ${formatPercentRatio(snapshot.laborCostRate)}，低于 ${formatPercentPoint(rules.thresholds.laborCostRed)} 健康红线`,
      });
    }
  }
  if (snapshot.staffingRate !== null) {
    highlights.push({
      tone: snapshot.staffingRate >= 0.9 ? "good" : "watch",
      text: `年末在职 ${snapshot.closing} 人，编制 ${snapshot.staffingQuota} 人，编制达成率 ${formatPercentRatio(snapshot.staffingRate)}`,
    });
  }
  const stable = quarters
    .filter((cell) => cell.opening >= 15 && cell.rate !== null && cell.light === "健康")
    .sort((a, b) => (a.rate ?? 0) - (b.rate ?? 0))[0];
  if (stable && stable.rate !== null) {
    highlights.push({
      tone: "good",
      text: `${stable.department}${stable.label}主动离职率 ${formatPercentRatio(stable.rate)}，在对照里相对稳`,
    });
  }

  const ranked = [...quarters]
    .filter((cell) => cell.opening >= 10 && cell.rate !== null)
    .sort((a, b) => {
      const weight = (cell: RateCell) => (cell.light === "预警" ? 2 : cell.light === "关注" ? 1 : 0);
      return weight(b) - weight(a) || (b.rate ?? 0) - (a.rate ?? 0);
    });
  const risks: NarrativeItem[] = [];
  const topTurnover = ranked[0];
  if (topTurnover && topTurnover.rate !== null) {
    const line = formatPercentPoint(rules.thresholds.turnoverRed);
    const rateText = formatPercentRatio(topTurnover.rate);
    const head = `${topTurnover.label}${topTurnover.department}主动离职率 ${rateText}`;
    risks.push({
      tone: toneOfLight(topTurnover.light),
      text:
        topTurnover.light === "预警"
          ? `${head}，超过红线 ${line}`
          : topTurnover.light === "关注"
            ? `${head}，已到关注线，红线是 ${line}`
            : `${head}，目前低于红线 ${line}`,
    });
  }
  const topCycle = [...cycles]
    .filter((cell) => cell.days !== null && cell.hires > 0)
    .sort((a, b) => (b.days ?? 0) - (a.days ?? 0))[0];
  if (topCycle && topCycle.days !== null) {
    risks.push({
      tone: toneOfLight(topCycle.light),
      text:
        topCycle.light === "预警"
          ? `${topCycle.department}招聘平均周期 ${formatDays(topCycle.days)}，长于红线 ${rules.thresholds.cycleRed}天`
          : topCycle.light === "关注"
            ? `${topCycle.department}招聘平均周期 ${formatDays(topCycle.days)}，已到关注线 ${rules.thresholds.cycleWarning}天`
            : `${topCycle.department}招聘平均周期 ${formatDays(topCycle.days)}，目前短于红线 ${rules.thresholds.cycleRed}天`,
    });
  }
  const topTenure = [...snapshot.tenure]
    .filter((item) => item.opening >= 5 && item.rate !== null)
    .sort((a, b) => (b.rate ?? 0) - (a.rate ?? 0))[0];
  if (topTenure && topTenure.rate !== null) {
    const light =
      topTenure.rate * 100 >= rules.thresholds.turnoverRed
        ? "预警"
        : topTenure.rate * 100 >= rules.thresholds.turnoverWarning
          ? "关注"
          : "健康";
    risks.push({
      tone: toneOfLight(light),
      text: `司龄「${topTenure.label}」主动离职率 ${formatPercentRatio(topTenure.rate)}（离职 ${topTenure.voluntary} 人 / 期初 ${topTenure.opening} 人）`,
    });
  }

  const suggestions: NarrativeItem[] = [];
  if (topTurnover && topTurnover.rate !== null) {
    suggestions.push({
      tone: toneOfLight(topTurnover.light),
      text: `建议围绕${topTurnover.department}${topTurnover.label}主动离职率 ${formatPercentRatio(topTurnover.rate)} 做复盘，先约谈骨干和直接主管，核对负荷、薪酬和项目排期。`,
    });
  }
  if (topCycle && topCycle.days !== null) {
    suggestions.push({
      tone: toneOfLight(topCycle.light),
      text: `建议把${topCycle.department}的平均到岗周期从 ${formatDays(topCycle.days)} 压到红线 ${rules.thresholds.cycleRed}天以内，提前备好可约谈的候选人。`,
    });
  }
  if (snapshot.laborCostRate !== null) {
    const point = formatPercentRatio(snapshot.laborCostRate);
    const line = formatPercentPoint(rules.thresholds.laborCostRed);
    if (snapshot.laborCostRate * 100 < rules.thresholds.laborCostRed) {
      suggestions.push({
        tone: "good",
        text: `人工成本率 ${point} 仍低于健康红线 ${line}，建议把余量优先用在高离职团队的保留上，而不是平均加码。`,
      });
    } else {
      suggestions.push({
        tone: "bad",
        text: `人工成本率 ${point} 已达到健康红线 ${line}，建议逐项核对成本包含项，先看低效岗位和一次性费用。`,
      });
    }
  }

  const fallbackHighlights: NarrativeItem[] = [
    {
      tone: "good",
      text: `期初在职 ${snapshot.opening} 人，期末在职 ${snapshot.closing} 人。`,
    },
    {
      tone: "good",
      text: `本期录用 ${snapshot.hires} 人，主动离职 ${snapshot.voluntary} 人，被动离职 ${snapshot.passive} 人。`,
    },
    {
      tone: "watch",
      text: "当前筛选下没有更多可单列的亮点，可换部门或周期再看。",
    },
  ];
  const fallbackRisks: NarrativeItem[] = [
    {
      tone: "watch",
      text: `本期主动离职 ${snapshot.voluntary} 人，被动离职 ${snapshot.passive} 人。`,
    },
    {
      tone: "watch",
      text: `期末较期初人数变化 ${snapshot.closing - snapshot.opening} 人。`,
    },
    {
      tone: "watch",
      text: "当前筛选下没有越过红线的项目，仍建议每月回看一次。",
    },
  ];
  const fallbackSuggestions: NarrativeItem[] = [
    {
      tone: "watch",
      text: "建议先固定离职率口径和人工成本包含项，再拿部门数字上会，避免同一张表两种算法。",
    },
    {
      tone: "watch",
      text: "建议把红线和司龄分段改成本公司口径后点「保存并生效」，摘要会按新规则重算。",
    },
    {
      tone: "watch",
      text: "建议导出前再核对一次部门筛选和复盘周期，图文与页面用的是同一套结果。",
    },
  ];

  return {
    highlights: take3(highlights, fallbackHighlights),
    risks: take3(risks, fallbackRisks),
    suggestions: take3(suggestions, fallbackSuggestions),
  };
}

export function narrativePlainText(
  narrative: Narrative,
  title: string,
): string {
  const block = (name: string, items: NarrativeItem[]) =>
    [name, ...items.map((item, index) => `${index + 1}. ${item.text}`)].join("\n");
  return [title, "", block("亮点", narrative.highlights), "", block("风险", narrative.risks), "", block("建议", narrative.suggestions)].join(
    "\n",
  );
}
