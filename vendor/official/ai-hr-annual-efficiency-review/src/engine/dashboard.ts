import { formatCount, formatDays, formatPercentPoint, formatPercentRatio, formatYuan } from "./format";
import {
  computeSnapshot,
  costLight,
  cycleLight,
  departmentCycles,
  liftLight,
  quarterlyTurnover,
  turnoverLight,
  type CycleCell,
  type RateCell,
  type Snapshot,
} from "./metrics";
import { buildNarrative, type Narrative } from "./narrative";
import type { Ledger, Light, Rules, ViewQuery } from "./types";

export interface Dashboard {
  snapshot: Snapshot;
  quarters: RateCell[];
  cycles: CycleCell[];
  narrative: Narrative;
  alerts: { text: string; tone: "bad" | "watch" }[];
  kpis: {
    liftText: string;
    liftLight: Light | null;
    costText: string;
    costLight: Light | null;
    turnoverText: string;
    turnoverLight: Light | null;
    turnoverSub: string | null;
    cycleText: string;
    cycleLight: Light | null;
    cycleSub: string | null;
    headcountText: string;
    staffingText: string;
    laborAmountText: string;
    costCompareText: string;
    perCapitaText: string;
    headcountArrow: string;
  };
}

export function buildDashboard(ledger: Ledger, rules: Rules, view: ViewQuery): Dashboard {
  const snapshot = computeSnapshot(ledger, rules, view);
  const quarters = quarterlyTurnover(ledger, rules, view);
  const cycles = departmentCycles(ledger, rules, view);
  const narrative = buildNarrative(snapshot, quarters, cycles, rules);
  const worst = [...quarters]
    .filter((cell) => cell.opening >= 10 && cell.rate !== null)
    .sort((a, b) => (b.rate ?? 0) - (a.rate ?? 0))[0];
  const slowest = [...cycles]
    .filter((cell) => cell.days !== null && cell.hires > 0)
    .sort((a, b) => (b.days ?? 0) - (a.days ?? 0))[0];
  const alerts: Dashboard["alerts"] = [];
  for (const cell of quarters) {
    if (cell.light === "预警" && cell.rate !== null && cell.opening >= 10) {
      alerts.push({
        tone: "bad",
        text: `${cell.label}${cell.department}主动离职率 ${formatPercentRatio(cell.rate)}，超过红线 ${rules.thresholds.turnoverRed}%`,
      });
    }
  }
  if (slowest && slowest.light === "预警" && slowest.days !== null) {
    alerts.push({
      tone: "bad",
      text: `${slowest.department}招聘平均周期 ${formatDays(slowest.days)}，长于红线 ${rules.thresholds.cycleRed}天`,
    });
  }
  const turnoverSub =
    worst && worst.light === "预警" && worst.rate !== null && view.department === "全公司"
      ? `${worst.label}${worst.department} ${formatPercentRatio(worst.rate)}`
      : null;
  const cycleSub =
    slowest &&
    slowest.days !== null &&
    view.department === "全公司" &&
    (slowest.light === "预警" || slowest.light === "关注")
      ? `${slowest.department} ${formatDays(slowest.days)}`
      : null;
  return {
    snapshot,
    quarters,
    cycles,
    narrative,
    alerts: alerts.slice(0, 3),
    kpis: {
      liftText: formatPercentRatio(snapshot.perCapitaLift),
      liftLight: liftLight(snapshot.perCapitaLift, rules),
      costText: formatPercentRatio(snapshot.laborCostRate),
      costLight: costLight(snapshot.laborCostRate, rules),
      turnoverText: formatPercentRatio(snapshot.voluntaryRate),
      turnoverLight: turnoverLight(snapshot.voluntaryRate, rules),
      turnoverSub,
      cycleText: formatDays(snapshot.avgCycleDays),
      cycleLight: cycleLight(snapshot.avgCycleDays, rules),
      cycleSub,
      headcountText: formatCount(snapshot.closing),
      staffingText: formatPercentRatio(snapshot.staffingRate),
      laborAmountText: formatYuan(snapshot.laborCost),
      costCompareText:
        snapshot.laborCostRate === null
          ? "人力成本率 —"
          : `人力成本率 ${formatPercentRatio(snapshot.laborCostRate)}，${
              snapshot.laborCostRate * 100 < rules.thresholds.laborCostRed ? "低于" : "达到"
            } ${formatPercentPoint(rules.thresholds.laborCostRed)} 健康红线`,
      perCapitaText: formatYuan(annualPerCapita(snapshot)),
      headcountArrow: arrowText(snapshot.opening > 0 ? (snapshot.closing - snapshot.opening) / snapshot.opening : null),
    },
  };
}

function annualPerCapita(snapshot: Snapshot): number {
  const average = snapshot.opening > 0 && snapshot.closing > 0 ? (snapshot.opening + snapshot.closing) / 2 : snapshot.closing;
  if (average <= 0) return 0;
  return snapshot.output / average;
}

function arrowText(ratio: number | null): string {
  if (ratio === null || !Number.isFinite(ratio)) return "—";
  const text = formatPercentRatio(Math.abs(ratio));
  if (ratio > 0.0005) return `↑ ${text}`;
  if (ratio < -0.0005) return `↓ ${text}`;
  return "持平";
}
