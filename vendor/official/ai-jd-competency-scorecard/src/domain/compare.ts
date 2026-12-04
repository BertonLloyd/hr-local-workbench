import { weightedTotal } from "./score";
import type { LevelId, Position } from "./types";
import { LEVEL_IDS } from "./types";

export const WATERSHED_TITLES = ["工作范围跃迁", "决策权限跃迁", "核心产出差异", "胜任力达标分值抬升"] as const;

export type WatershedTitle = (typeof WATERSHED_TITLES)[number];

export type Watershed = {
  title: WatershedTitle;
  lower: string;
  upper: string;
  highlight: string;
};

export type DimensionLift = {
  lowerName: string;
  upperName: string;
  lowerTarget: number;
  upperTarget: number;
};

export type LadderComparison = {
  sameTrack: boolean;
  adjacent: boolean;
  lowerTarget: number;
  upperTarget: number;
  lift: number;
  watersheds: Watershed[];
  dimensions: DimensionLift[];
};

export const ADJACENT_PAIRS: [LevelId, LevelId][] = [
  ["L1", "L2"],
  ["L2", "L3"],
  ["L3", "L4"],
];

export function levelIndex(levelId: LevelId): number {
  return LEVEL_IDS.indexOf(levelId);
}

export function isAdjacent(lower: LevelId, upper: LevelId): boolean {
  return levelIndex(upper) - levelIndex(lower) === 1;
}

export function weightedTarget(position: Position): number {
  return weightedTotal(position.competencies.map((item) => ({ weight: item.weight, score: item.target })));
}

export function buildComparison(lower: Position, upper: Position): LadderComparison {
  const lowerTarget = weightedTarget(lower);
  const upperTarget = weightedTarget(upper);
  const lift = Math.round((upperTarget - lowerTarget) * 100) / 100;
  const count = Math.max(lower.competencies.length, upper.competencies.length);
  const dimensions: DimensionLift[] = Array.from({ length: count }, (_, index) => ({
    lowerName: lower.competencies[index]?.name ?? "",
    upperName: upper.competencies[index]?.name ?? "",
    lowerTarget: lower.competencies[index]?.target ?? 0,
    upperTarget: upper.competencies[index]?.target ?? 0,
  }));
  return {
    sameTrack: lower.trackId === upper.trackId,
    adjacent: isAdjacent(lower.levelId, upper.levelId),
    lowerTarget,
    upperTarget,
    lift,
    watersheds: [
      {
        title: "工作范围跃迁",
        lower: lower.workScope,
        upper: upper.workScope,
        highlight: `工作范围由「${lower.workScope}」跃迁为「${upper.workScope}」。管辖从「${lower.span}」变为「${upper.span}」。`,
      },
      {
        title: "决策权限跃迁",
        lower: lower.decision,
        upper: upper.decision,
        highlight: `决策权限由「${lower.decision}」抬升为「${upper.decision}」。`,
      },
      {
        title: "核心产出差异",
        lower: lower.outputHeadline,
        upper: upper.outputHeadline,
        highlight: `核心产出从「${lower.outputHeadline}」转为「${upper.outputHeadline}」。`,
      },
      {
        title: "胜任力达标分值抬升",
        lower: `加权目标 ${lowerTarget.toFixed(2)} 分`,
        upper: `加权目标 ${upperTarget.toFixed(2)} 分`,
        highlight: `胜任力达标加权目标从 ${lowerTarget.toFixed(2)} 分抬升到 ${upperTarget.toFixed(2)} 分，抬升 ${lift.toFixed(2)} 分。`,
      },
    ],
    dimensions,
  };
}

export function posterLines(positionLower: Position, positionUpper: Position, comparison: LadderComparison): string[] {
  const lines = [
    "职级对比一页纸",
    `${positionLower.trackName}`,
    `${positionLower.title} ${positionLower.levelCode} 对照 ${positionUpper.title} ${positionUpper.levelCode}`,
    `${positionLower.levelLadder} 对照 ${positionUpper.levelLadder}`,
  ];
  for (const item of comparison.watersheds) {
    lines.push(item.title);
    lines.push(item.highlight);
  }
  for (const item of comparison.dimensions) {
    lines.push(`${item.lowerName} ${item.lowerTarget.toFixed(1)} → ${item.upperName} ${item.upperTarget.toFixed(1)}`);
  }
  return lines;
}
